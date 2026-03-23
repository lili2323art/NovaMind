require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const { uploadFile, getPrivateDownloadUrl } = require('./utils/qiniu');
const { chatWithHardwareAssistant } = require('./utils/ai');
const { loadConfig, saveConfig, loadSessionsIndex, loadSession, saveSession, deleteSession } = require('./utils/memory');

const app = express();
const port = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Configure multer for temporary file storage
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
const upload = multer({ dest: uploadDir });

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// Upload endpoint
app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const localFilePath = req.file.path;
    const originalName = req.file.originalname;
    // Generate a unique key for Qiniu
    const key = `knowledge-base/${Date.now()}-${originalName}`;

    console.log(`Uploading ${originalName} to Qiniu...`);
    
    // Upload to Qiniu
    const result = await uploadFile(localFilePath, key);
    
    // Clean up local file
    fs.unlinkSync(localFilePath);

    res.json({
      success: true,
      message: 'File uploaded successfully',
      data: {
        url: result.url, // 这是一个带有签名的私有下载链接
        key: result.key,
        name: originalName,
        size: req.file.size
      }
    });
  } catch (error) {
    console.error('Upload error:', error);
    // Clean up local file if it exists
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: error.message || 'Failed to upload file' });
  }
});

// 获取私有文件的临时下载链接
app.get('/api/file-url', (req, res) => {
  try {
    const { key } = req.query;
    if (!key) {
      return res.status(400).json({ error: 'File key is required' });
    }
    
    const url = getPrivateDownloadUrl(key);
    res.json({
      success: true,
      data: { url }
    });
  } catch (error) {
    console.error('Get file url error:', error);
    res.status(500).json({ error: 'Failed to generate download url' });
  }
});

// Chat endpoint
app.post('/api/chat', async (req, res) => {
  try {
    const { messages, systemPrompt, model } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'Invalid messages format' });
    }

    console.log('Received chat request, calling Qiniu AI...');
    
    // Call Qiniu AI
    const reply = await chatWithHardwareAssistant(messages, systemPrompt, model);

    res.json({
      success: true,
      data: {
        role: 'assistant',
        content: reply
      }
    });
  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({ error: error.message || 'Failed to get AI response' });
  }
});

// ─── Memory API ─────────────────────────────────────────────────────────────

// 加载 Agent 配置
app.get('/api/memory/config', async (req, res) => {
  try {
    const config = await loadConfig();
    res.json({ success: true, data: config });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 保存 Agent 配置
app.put('/api/memory/config', async (req, res) => {
  try {
    await saveConfig(req.body);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 获取所有会话列表
app.get('/api/memory/sessions', async (req, res) => {
  try {
    const index = await loadSessionsIndex();
    res.json({ success: true, data: index });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 获取单个会话消息
app.get('/api/memory/sessions/:id', async (req, res) => {
  try {
    const session = await loadSession(req.params.id);
    res.json({ success: true, data: session });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 保存会话消息
app.put('/api/memory/sessions/:id', async (req, res) => {
  try {
    const { messages, title } = req.body;
    await saveSession(req.params.id, messages, title || '新会话');
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 删除会话
app.delete('/api/memory/sessions/:id', async (req, res) => {
  try {
    await deleteSession(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────

// 托管前端构建产物（打包模式下前后端同端口）
const distPath = path.join(__dirname, '../../dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  // 所有非 /api 路由都返回 index.html（支持前端路由，Express v5 语法）
  app.get('/*path', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(distPath, 'index.html'));
    }
  });
}

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
  console.log('Make sure you have configured your .env file with Qiniu credentials.');
});