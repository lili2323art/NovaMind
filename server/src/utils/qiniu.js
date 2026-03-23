const qiniu = require('qiniu');

const accessKey = process.env.QINIU_ACCESS_KEY;
const secretKey = process.env.QINIU_SECRET_KEY;
const bucket = process.env.QINIU_BUCKET;
const domain = process.env.QINIU_DOMAIN; // 你的七牛云绑定域名或测试域名

const mac = new qiniu.auth.digest.Mac(accessKey, secretKey);
const config = new qiniu.conf.Config();
// 根据你的存储空间所在区域设置，例如华东 z0，华北 z1，华南 z2
config.zone = qiniu.zone.Zone_z0; 

const getUploadToken = () => {
  const options = {
    scope: bucket,
    expires: 7200 // token 过期时间
  };
  const putPolicy = new qiniu.rs.PutPolicy(options);
  return putPolicy.uploadToken(mac);
};

// 生成私有空间的下载链接
const getPrivateDownloadUrl = (key) => {
  const deadline = parseInt(Date.now() / 1000) + 3600; // 1小时过期
  const bucketManager = new qiniu.rs.BucketManager(mac, config);
  const privateDownloadUrl = bucketManager.privateDownloadUrl(domain, key, deadline);
  return privateDownloadUrl;
};

const uploadFile = (localFilePath, key) => {
  const uploadToken = getUploadToken();
  const formUploader = new qiniu.form_up.FormUploader(config);
  const putExtra = new qiniu.form_up.PutExtra();

  return new Promise((resolve, reject) => {
    formUploader.putFile(uploadToken, key, localFilePath, putExtra, (respErr, respBody, respInfo) => {
      if (respErr) {
        reject(respErr);
        return;
      }
      if (respInfo.statusCode === 200) {
        // 对于私有空间，返回带有签名的临时下载链接
        const privateUrl = getPrivateDownloadUrl(respBody.key);
        resolve({
          url: privateUrl,
          key: respBody.key,
          ...respBody
        });
      } else {
        reject(new Error(`Upload failed: ${respInfo.statusCode} ${JSON.stringify(respBody)}`));
      }
    });
  });
};

module.exports = {
  getUploadToken,
  uploadFile,
  getPrivateDownloadUrl
};
