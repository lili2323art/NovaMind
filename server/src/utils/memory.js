const qiniu = require('qiniu');
const https = require('https');
const http = require('http');

const accessKey = process.env.QINIU_ACCESS_KEY;
const secretKey = process.env.QINIU_SECRET_KEY;
const bucket = process.env.QINIU_BUCKET;
const domain = process.env.QINIU_DOMAIN;

const mac = new qiniu.auth.digest.Mac(accessKey, secretKey);
const qiniuConfig = new qiniu.conf.Config();
qiniuConfig.zone = qiniu.zone.Zone_z0;

const bucketManager = new qiniu.rs.BucketManager(mac, qiniuConfig);
const formUploader = new qiniu.form_up.FormUploader(qiniuConfig);

// 生成上传 token（覆盖写入）
const getOverwriteToken = (key) => {
  const options = { scope: `${bucket}:${key}`, expires: 7200 };
  const putPolicy = new qiniu.rs.PutPolicy(options);
  return putPolicy.uploadToken(mac);
};

// 将 JSON 对象直接上传到 Kodo（内存中，不落本地磁盘）
const writeJSON = (key, data) => {
  const jsonStr = JSON.stringify(data, null, 2);
  const token = getOverwriteToken(key);
  const putExtra = new qiniu.form_up.PutExtra();

  return new Promise((resolve, reject) => {
    formUploader.put(token, key, jsonStr, putExtra, (err, body, info) => {
      if (err) return reject(err);
      if (info.statusCode === 200) return resolve(body);
      reject(new Error(`writeJSON failed: ${info.statusCode} ${JSON.stringify(body)}`));
    });
  });
};

// 从 Kodo 读取 JSON（通过私有下载链接获取内容）
const readJSON = (key) => {
  return new Promise((resolve, reject) => {
    const deadline = Math.floor(Date.now() / 1000) + 3600;
    const url = bucketManager.privateDownloadUrl(domain, key, deadline);

    const client = url.startsWith('https') ? https : http;
    client.get(url, (res) => {
      if (res.statusCode === 404) return resolve(null); // 文件不存在
      if (res.statusCode !== 200) return reject(new Error(`readJSON HTTP ${res.statusCode}`));

      let rawData = '';
      res.on('data', (chunk) => { rawData += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(rawData));
        } catch (e) {
          reject(new Error('readJSON parse error: ' + e.message));
        }
      });
    }).on('error', reject);
  });
};

// 删除 Kodo 上的文件
const deleteKey = (key) => {
  return new Promise((resolve, reject) => {
    bucketManager.delete(bucket, key, (err, body, info) => {
      if (err) return reject(err);
      resolve(body);
    });
  });
};

// ─── 配置相关 ────────────────────────────────────────────────
const CONFIG_KEY = 'memory/config.json';

const loadConfig = () => readJSON(CONFIG_KEY);
const saveConfig = (config) => writeJSON(CONFIG_KEY, config);

// ─── 会话相关 ────────────────────────────────────────────────
const SESSIONS_INDEX_KEY = 'memory/sessions/index.json';

const loadSessionsIndex = async () => {
  const index = await readJSON(SESSIONS_INDEX_KEY);
  return index || [];
};

const saveSessionsIndex = (index) => writeJSON(SESSIONS_INDEX_KEY, index);

const sessionKey = (id) => `memory/sessions/${id}.json`;

const loadSession = (id) => readJSON(sessionKey(id));

const saveSession = async (id, messages, title) => {
  // 写入消息内容
  await writeJSON(sessionKey(id), { id, title, messages, updatedAt: new Date().toISOString() });

  // 更新索引
  const index = await loadSessionsIndex();
  const existing = index.findIndex(s => s.id === id);
  const meta = { id, title, updatedAt: new Date().toISOString(), messageCount: messages.length };
  if (existing >= 0) index[existing] = meta;
  else index.unshift(meta);
  await saveSessionsIndex(index);
};

const deleteSession = async (id) => {
  try { await deleteKey(sessionKey(id)); } catch (_) {}
  const index = await loadSessionsIndex();
  await saveSessionsIndex(index.filter(s => s.id !== id));
};

module.exports = {
  loadConfig,
  saveConfig,
  loadSessionsIndex,
  loadSession,
  saveSession,
  deleteSession,
};
