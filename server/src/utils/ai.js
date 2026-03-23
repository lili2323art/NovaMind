const OpenAI = require('openai');

// 七牛云的 AI 推理接口通常兼容 OpenAI 格式
const openai = new OpenAI({
  apiKey: process.env.QINIU_AI_API_KEY || 'dummy_key', // 防止未配置时直接报错崩溃
  baseURL: process.env.QINIU_AI_BASE_URL || 'https://api.qiniu.com/v1', // 请替换为七牛云控制台实际提供的 Endpoint
});

const chatWithHardwareAssistant = async (messages, customSystemPrompt, model) => {
  try {
    if (!process.env.QINIU_AI_API_KEY) {
      throw new Error('QINIU_AI_API_KEY is not configured in .env file');
    }

    const systemPrompt = customSystemPrompt || '你是一个专业的硬件开发 AI 助手，精通 ROS2、3D打印、RK3588 等硬件开发知识。';
    const selectedModel = model || process.env.QINIU_AI_MODEL || 'deepseek-v3';

    const completion = await openai.chat.completions.create({
      model: selectedModel,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages
      ],
      temperature: 0.7,
      stream: false,
    });
    
    return completion.choices[0].message.content;
  } catch (error) {
    console.error('AI Inference Error:', error);
    throw error;
  }
};

module.exports = {
  chatWithHardwareAssistant
};
