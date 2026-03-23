import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Send, User, FileText, X, Settings, Database, UploadCloud, Menu, MessageSquare, AlertCircle, Zap, Plus, Trash2, Clock, ChevronRight } from 'lucide-react';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp?: string;
}

interface KnowledgeFile {
  id: string;
  name: string;
  size: string;
  uploadTime: string;
  status: 'uploading' | 'ready' | 'error';
  url?: string;
}

interface SessionMeta {
  id: string;
  title: string;
  updatedAt: string;
  messageCount: number;
}

interface AgentConfig {
  agentName: string;
  agentEmoji: string;
  agentTone: string;
  systemPrompt: string;
  expertiseTags: string[];
  selectedModel: string;
}

// 开发模式用 localhost:3001，打包后前后端同端口，用相对路径
const API_BASE_URL = import.meta.env.DEV ? 'http://localhost:3001/api' : '/api';

const MODEL_LIST = [
  { id: 'deepseek-v3', name: 'DeepSeek V3', desc: '均衡性能，推荐日常使用' },
  { id: 'deepseek-r1-0528', name: 'DeepSeek R1', desc: '强推理，带思维链，适合复杂问题' },
  { id: 'kimi-k2', name: 'Kimi K2', desc: '长文本理解超强，综合能力出色' },
  { id: 'moonshotai/kimi-k2.5', name: 'Kimi K2.5', desc: 'Kimi 最新旗舰版' },
  { id: 'qwen3-235b-a22b', name: 'Qwen3 235B', desc: '千问3 超大参数旗舰，中文最强' },
  { id: 'qwen3-max', name: 'Qwen3 Max', desc: '千问3 高性能版' },
  { id: 'doubao-seed-1.6-thinking', name: 'Doubao Thinking', desc: '豆包推理版，逻辑思维强' },
];

const EMOJI_OPTIONS = ['🤖', '🧠', '🦊', '🐬', '🦋', '🌟', '⚡', '🔮', '🎯', '🚀', '💡', '🎨'];

const TONE_OPTIONS = [
  { id: 'professional', label: '严谨专业', desc: '逻辑清晰，引用准确', prompt: '回答时要严谨、专业，注重逻辑结构，引用可靠依据，避免模糊表达。' },
  { id: 'friendly', label: '轻松友好', desc: '亲切自然，易于理解', prompt: '回答时语气亲切自然，像朋友聊天一样，用通俗易懂的语言表达。' },
  { id: 'concise', label: '简洁直接', desc: '言简意赅，直达重点', prompt: '回答时言简意赅，直接给出核心内容，避免冗余解释。' },
  { id: 'creative', label: '发散创意', desc: '思维开阔，多角度分析', prompt: '回答时鼓励发散思维，提供多角度、有创意的分析和建议。' },
];

const SUGGESTIONS = [
  '帮我制定今天的学习计划',
  '解释一个我不理解的概念',
  '帮我润色这段文字',
  '分析一个问题的利与弊',
  '帮我头脑风暴一些想法',
  '总结一篇文章的核心内容',
];

const DEFAULT_CONFIG: AgentConfig = {
  agentName: '我的专属 Agent',
  agentEmoji: '🤖',
  agentTone: 'friendly',
  systemPrompt: '你是我的专属个人 AI 助手，随时准备帮助我解答问题、分析信息、提供建议。',
  expertiseTags: ['写作', '分析', '规划', '学习'],
  selectedModel: 'deepseek-v3',
};

function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1">
      {[0, 1, 2].map((i) => (
        <span key={i} className="w-1.5 h-1.5 bg-teal-400 rounded-full animate-bounce"
          style={{ animationDelay: `${i * 0.15}s`, animationDuration: '0.8s' }} />
      ))}
    </span>
  );
}

function MessageContent({ content }: { content: string }) {
  const parts = content.split(/(```[\s\S]*?```)/g);
  return (
    <div className="space-y-2">
      {parts.map((part, idx) => {
        if (part.startsWith('```')) {
          const lines = part.split('\n');
          const lang = lines[0].replace('```', '').trim();
          const code = lines.slice(1, -1).join('\n');
          return (
            <div key={idx} className="rounded-lg overflow-hidden border border-white/10">
              {lang && <div className="px-3 py-1.5 bg-white/5 text-xs text-teal-400 font-mono border-b border-white/10">{lang}</div>}
              <pre className="p-3 text-xs text-gray-300 font-mono overflow-x-auto bg-black/30 leading-relaxed whitespace-pre-wrap break-words">{code}</pre>
            </div>
          );
        }
        return <p key={idx} className="whitespace-pre-wrap leading-relaxed">{part}</p>;
      })}
    </div>
  );
}

export default function AgentDashboard() {
  // ─── Agent 配置 ───
  const [agentName, setAgentName] = useState(DEFAULT_CONFIG.agentName);
  const [agentEmoji, setAgentEmoji] = useState(DEFAULT_CONFIG.agentEmoji);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [agentTone, setAgentTone] = useState(DEFAULT_CONFIG.agentTone);
  const [systemPrompt, setSystemPrompt] = useState(DEFAULT_CONFIG.systemPrompt);
  const [expertiseTags, setExpertiseTags] = useState<string[]>(DEFAULT_CONFIG.expertiseTags);
  const [tagInput, setTagInput] = useState('');
  const [selectedModel, setSelectedModel] = useState(DEFAULT_CONFIG.selectedModel);

  // ─── 会话管理 ───
  const [sessions, setSessions] = useState<SessionMeta[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);

  // ─── 知识库 ───
  const [knowledgeFiles, setKnowledgeFiles] = useState<KnowledgeFile[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ─── UI 状态 ───
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [activeSection, setActiveSection] = useState<'persona' | 'knowledge' | 'sessions'>('persona');
  const [configSaving, setConfigSaving] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const configSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ─── 初始化：加载配置和会话列表 ───
  useEffect(() => {
    fetch(`${API_BASE_URL}/health`)
      .then(r => r.json())
      .then(() => {
        setServerError(null);
        loadInitialData();
      })
      .catch(() => setServerError('后端服务未启动，请在 server 目录下运行 npm start'));
  }, []);

  const loadInitialData = async () => {
    try {
      // 加载配置
      const cfgRes = await fetch(`${API_BASE_URL}/memory/config`);
      const cfgData = await cfgRes.json();
      if (cfgData.success && cfgData.data) {
        const c: AgentConfig = cfgData.data;
        if (c.agentName) setAgentName(c.agentName);
        if (c.agentEmoji) setAgentEmoji(c.agentEmoji);
        if (c.agentTone) setAgentTone(c.agentTone);
        if (c.systemPrompt) setSystemPrompt(c.systemPrompt);
        if (c.expertiseTags) setExpertiseTags(c.expertiseTags);
        if (c.selectedModel) setSelectedModel(c.selectedModel);
      }
    } catch (_) {}

    try {
      // 加载会话列表
      const sessRes = await fetch(`${API_BASE_URL}/memory/sessions`);
      const sessData = await sessRes.json();
      if (sessData.success) {
        setSessions(sessData.data || []);
        // 自动加载最近一条会话
        if (sessData.data && sessData.data.length > 0) {
          await switchSession(sessData.data[0].id);
        }
      }
    } catch (_) {}
  };

  // ─── 自动保存配置（防抖 1.5s）───
  const scheduleConfigSave = useCallback((config: AgentConfig) => {
    if (configSaveTimerRef.current) clearTimeout(configSaveTimerRef.current);
    configSaveTimerRef.current = setTimeout(async () => {
      setConfigSaving(true);
      try {
        await fetch(`${API_BASE_URL}/memory/config`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(config),
        });
      } catch (_) {}
      setConfigSaving(false);
    }, 1500);
  }, []);

  useEffect(() => {
    scheduleConfigSave({ agentName, agentEmoji, agentTone, systemPrompt, expertiseTags, selectedModel });
  }, [agentName, agentEmoji, agentTone, systemPrompt, expertiseTags, selectedModel]);

  // ─── 立即保存会话并刷新列表 ───
  const saveSessionNow = useCallback(async (sessionId: string, msgs: Message[]) => {
    const title = msgs.find(m => m.role === 'user')?.content?.slice(0, 30) || '新会话';
    try {
      await fetch(`${API_BASE_URL}/memory/sessions/${sessionId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: msgs, title }),
      });
      // 刷新会话列表
      const res = await fetch(`${API_BASE_URL}/memory/sessions`);
      const data = await res.json();
      if (data.success) setSessions(data.data || []);
    } catch (_) {}
  }, []);

  // ─── 会话操作 ───
  const switchSession = async (id: string) => {
    try {
      const res = await fetch(`${API_BASE_URL}/memory/sessions/${id}`);
      const data = await res.json();
      if (data.success && data.data) {
        setCurrentSessionId(id);
        setMessages(data.data.messages || []);
      }
    } catch (_) {}
  };

  const newSession = () => {
    const id = `session-${Date.now()}`;
    setCurrentSessionId(id);
    setMessages([]);
  };

  const removeSession = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await fetch(`${API_BASE_URL}/memory/sessions/${id}`, { method: 'DELETE' });
      setSessions(prev => prev.filter(s => s.id !== id));
      if (currentSessionId === id) {
        setCurrentSessionId(null);
        setMessages([]);
      }
    } catch (_) {}
  };

  // ─── 滚动到底部 ───
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, isLoading]);

  // ─── 自动调整 textarea 高度 ───
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 128) + 'px';
    }
  }, [input]);

  // ─── 构建最终系统提示词 ───
  const buildFinalSystemPrompt = () => {
    const tonePrompt = TONE_OPTIONS.find(t => t.id === agentTone)?.prompt || '';
    const tagsStr = expertiseTags.length > 0 ? `\n\n我的专长领域包括：${expertiseTags.join('、')}。` : '';
    const knowledgeStr = knowledgeFiles.filter(f => f.status === 'ready').length > 0
      ? `\n\n用户已上传以下参考文档：${knowledgeFiles.filter(f => f.status === 'ready').map(f => f.name).join(', ')}。请在回答时参考这些文档的背景。`
      : '';
    return systemPrompt + '\n\n' + tonePrompt + tagsStr + knowledgeStr;
  };

  // ─── 发送消息 ───
  const handleSend = async (overrideInput?: string) => {
    const userInput = overrideInput ?? input;
    if (!userInput.trim()) return;

    // 如果没有当前会话，自动创建新会话 ID
    let activeSessionId = currentSessionId;
    if (!activeSessionId) {
      activeSessionId = `session-${Date.now()}`;
      setCurrentSessionId(activeSessionId);
    }

    const newMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: userInput,
      timestamp: new Date().toISOString(),
    };

    const updatedMsgs = [...messages, newMsg];
    setMessages(updatedMsgs);
    setInput('');
    setIsLoading(true);
    setServerError(null);

    try {
      const chatHistory = updatedMsgs.map(m => ({ role: m.role, content: m.content }));
      const response = await fetch(`${API_BASE_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: chatHistory, systemPrompt: buildFinalSystemPrompt(), model: selectedModel }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to get response');

      const replyMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: data.data.content,
        timestamp: new Date().toISOString(),
      };
      const finalMsgs = [...updatedMsgs, replyMsg];
      setMessages(finalMsgs);
      // 对话完成后立即保存到历史会话
      saveSessionNow(activeSessionId, finalMsgs);
    } catch (error: any) {
      if (error.message === 'Failed to fetch') setServerError('无法连接到后端服务。');
      const errMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: error.message === 'Failed to fetch' ? '后端服务未连接，请检查服务是否已启动。' : `❌ 发生错误: ${error.message}`,
        timestamp: new Date().toISOString(),
      };
      const finalMsgs = [...updatedMsgs, errMsg];
      setMessages(finalMsgs);
      saveSessionNow(activeSessionId, finalMsgs);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  // ─── 文件上传 ───
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    const file = e.target.files[0];
    const newFile: KnowledgeFile = {
      id: Date.now().toString(), name: file.name,
      size: (file.size / 1024 / 1024).toFixed(2) + ' MB',
      uploadTime: new Date().toISOString().split('T')[0], status: 'uploading',
    };
    setKnowledgeFiles(prev => [newFile, ...prev]);
    setServerError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`${API_BASE_URL}/upload`, { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setKnowledgeFiles(prev => prev.map(f => f.id === newFile.id ? { ...f, status: 'ready', url: data.data.url } : f));
    } catch (error: any) {
      setKnowledgeFiles(prev => prev.map(f => f.id === newFile.id ? { ...f, status: 'error' } : f));
      if (error.message === 'Failed to fetch') setServerError('无法连接到后端服务。');
      else alert(`上传失败: ${error.message}`);
    }
  };

  const addTag = () => {
    const t = tagInput.trim();
    if (t && !expertiseTags.includes(t)) setExpertiseTags(prev => [...prev, t]);
    setTagInput('');
  };

  const formatTime = (iso?: string) => {
    if (!iso) return '';
    return new Date(iso).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    const today = new Date();
    if (d.toDateString() === today.toDateString()) return '今天 ' + d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    return d.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
  };

  const isWelcomeScreen = messages.length === 0;

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: '#0D1117', fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif" }}>

      {/* Mobile menu button */}
      {!isSidebarOpen && (
        <button className="md:hidden fixed top-4 left-4 z-50 p-2.5 rounded-xl transition-all duration-200"
          style={{ background: 'rgba(255,255,255,0.08)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.12)' }}
          onClick={() => setIsSidebarOpen(true)}>
          <Menu className="w-5 h-5 text-gray-300" />
        </button>
      )}

      {/* ─── Sidebar ─── */}
      <div className={`${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} transition-transform duration-300 fixed md:relative z-40 w-80 h-full flex flex-col`}
        style={{ background: '#161B22', borderRight: '1px solid rgba(255,255,255,0.06)' }}>

        {/* Sidebar Header */}
        <div className="p-5 flex items-center justify-between" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <div className="flex items-center gap-3">
            <div className="relative w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-xl select-none"
              style={{ background: 'linear-gradient(135deg, #0FBBAD 0%, #06B6D4 100%)' }}>
              {agentEmoji}
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2" style={{ borderColor: '#161B22' }} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">{agentName}</h2>
              <p className="text-xs flex items-center gap-1" style={{ color: '#6B7280' }}>
                {configSaving ? <><span className="w-1.5 h-1.5 rounded-full bg-yellow-400 inline-block" />保存中...</> : <><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />已同步到云端</>}
              </p>
            </div>
          </div>
          <button className="md:hidden p-1.5 rounded-lg transition-colors hover:bg-white/5" onClick={() => setIsSidebarOpen(false)}>
            <X className="w-4 h-4 text-gray-400" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="p-3" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <div className="flex rounded-xl p-1" style={{ background: 'rgba(255,255,255,0.04)' }}>
            {[
              { id: 'persona', label: 'Agent', icon: <Settings className="w-3 h-3" /> },
              { id: 'sessions', label: '会话', icon: <Clock className="w-3 h-3" /> },
              { id: 'knowledge', label: '知识库', icon: <Database className="w-3 h-3" /> },
            ].map(tab => (
              <button key={tab.id} onClick={() => setActiveSection(tab.id as any)}
                className={`flex-1 flex items-center justify-center gap-1 py-2 px-2 rounded-lg text-xs font-medium transition-all duration-200`}
                style={activeSection === tab.id ? { background: 'rgba(13,188,173,0.15)', color: '#2DD4BF' } : { color: '#6B7280' }}>
                {tab.icon}{tab.label}
                {tab.id === 'knowledge' && knowledgeFiles.filter(f => f.status === 'ready').length > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold" style={{ background: 'rgba(13,188,173,0.2)', color: '#2DD4BF' }}>
                    {knowledgeFiles.filter(f => f.status === 'ready').length}
                  </span>
                )}
                {tab.id === 'sessions' && sessions.length > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold" style={{ background: 'rgba(13,188,173,0.2)', color: '#2DD4BF' }}>
                    {sessions.length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Sidebar Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">

          {/* ── Agent 设定 ── */}
          {activeSection === 'persona' && (
            <div className="space-y-4 animate-fadeIn">
              {/* Avatar + Name */}
              <div className="flex gap-3 items-start">
                <div className="flex-shrink-0">
                  <p className="text-xs font-medium mb-2" style={{ color: '#9CA3AF' }}>头像</p>
                  <button onClick={() => setShowEmojiPicker(v => !v)}
                    className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl transition-all duration-200 hover:scale-105"
                    style={{ background: 'linear-gradient(135deg, #0FBBAD 0%, #06B6D4 100%)', boxShadow: '0 4px 15px rgba(13,188,173,0.3)' }}>
                    {agentEmoji}
                  </button>
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-medium mb-2" style={{ color: '#9CA3AF' }}>Agent 名称</label>
                  <input type="text" value={agentName} onChange={e => setAgentName(e.target.value)}
                    className="w-full text-sm px-3 py-2.5 rounded-xl outline-none transition-all duration-200"
                    style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: '#E5E7EB', caretColor: '#2DD4BF' }}
                    onFocus={e => { e.target.style.borderColor = 'rgba(45,212,191,0.4)'; e.target.style.boxShadow = '0 0 0 3px rgba(45,212,191,0.08)'; }}
                    onBlur={e => { e.target.style.borderColor = 'rgba(255,255,255,0.08)'; e.target.style.boxShadow = 'none'; }} />
                </div>
              </div>
              {showEmojiPicker && (
                <div className="grid grid-cols-6 gap-1.5 p-3 rounded-xl animate-fadeIn" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                  {EMOJI_OPTIONS.map(emoji => (
                    <button key={emoji} onClick={() => { setAgentEmoji(emoji); setShowEmojiPicker(false); }}
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-xl transition-all duration-150 hover:scale-110"
                      style={{ background: agentEmoji === emoji ? 'rgba(45,212,191,0.2)' : 'rgba(255,255,255,0.04)' }}>
                      {emoji}
                    </button>
                  ))}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium mb-2" style={{ color: '#9CA3AF' }}>角色设定</label>
                <textarea value={systemPrompt} onChange={e => setSystemPrompt(e.target.value)} rows={4}
                  className="w-full text-sm px-3 py-2.5 rounded-xl outline-none transition-all duration-200 resize-none leading-relaxed"
                  placeholder="描述你的 Agent 的角色、专长和任务..."
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: '#E5E7EB', caretColor: '#2DD4BF' }}
                  onFocus={e => { e.target.style.borderColor = 'rgba(45,212,191,0.4)'; e.target.style.boxShadow = '0 0 0 3px rgba(45,212,191,0.08)'; }}
                  onBlur={e => { e.target.style.borderColor = 'rgba(255,255,255,0.08)'; e.target.style.boxShadow = 'none'; }} />
              </div>
              <div>
                <p className="text-xs font-medium mb-2" style={{ color: '#9CA3AF' }}>回复风格</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {TONE_OPTIONS.map(tone => (
                    <button key={tone.id} onClick={() => setAgentTone(tone.id)} className="text-left px-3 py-2 rounded-xl transition-all duration-200"
                      style={agentTone === tone.id ? { background: 'rgba(45,212,191,0.1)', border: '1px solid rgba(45,212,191,0.35)' } : { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <p className="text-xs font-medium" style={{ color: agentTone === tone.id ? '#2DD4BF' : '#E5E7EB' }}>{tone.label}</p>
                      <p className="text-[10px] mt-0.5" style={{ color: '#6B7280' }}>{tone.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs font-medium mb-2" style={{ color: '#9CA3AF' }}>专长标签</p>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {expertiseTags.map(tag => (
                    <span key={tag} className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs cursor-pointer group"
                      style={{ background: 'rgba(45,212,191,0.08)', color: '#2DD4BF', border: '1px solid rgba(45,212,191,0.15)' }}
                      onClick={() => setExpertiseTags(prev => prev.filter(t => t !== tag))} title="点击删除">
                      {tag}<X className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input type="text" value={tagInput} onChange={e => setTagInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); const t = tagInput.trim(); if (t && !expertiseTags.includes(t)) setExpertiseTags(p => [...p, t]); setTagInput(''); } }}
                    placeholder="添加标签..." className="flex-1 text-xs px-3 py-2 rounded-lg outline-none transition-all duration-200"
                    style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: '#E5E7EB', caretColor: '#2DD4BF' }}
                    onFocus={e => { e.target.style.borderColor = 'rgba(45,212,191,0.4)'; }}
                    onBlur={e => { e.target.style.borderColor = 'rgba(255,255,255,0.08)'; }} />
                  <button onClick={addTag} className="px-3 py-2 rounded-lg transition-colors"
                    style={{ background: 'rgba(45,212,191,0.1)', color: '#2DD4BF', border: '1px solid rgba(45,212,191,0.2)' }}>
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-2" style={{ color: '#9CA3AF' }}>AI 模型</label>
                <div className="space-y-1.5">
                  {MODEL_LIST.map(m => (
                    <button key={m.id} onClick={() => setSelectedModel(m.id)} className="w-full text-left px-3 py-2.5 rounded-xl transition-all duration-200"
                      style={selectedModel === m.id ? { background: 'rgba(45,212,191,0.1)', border: '1px solid rgba(45,212,191,0.35)' } : { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium" style={{ color: selectedModel === m.id ? '#2DD4BF' : '#E5E7EB' }}>{m.name}</span>
                        {selectedModel === m.id && <span className="w-1.5 h-1.5 rounded-full bg-teal-400 flex-shrink-0" />}
                      </div>
                      <p className="text-[11px] mt-0.5" style={{ color: '#6B7280' }}>{m.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── 会话管理 ── */}
          {activeSection === 'sessions' && (
            <div className="space-y-3 animate-fadeIn">
              <button onClick={newSession}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl transition-all duration-200"
                style={{ background: 'rgba(45,212,191,0.06)', border: '1.5px dashed rgba(45,212,191,0.25)', color: '#2DD4BF' }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(45,212,191,0.12)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(45,212,191,0.06)'; }}>
                <Plus className="w-4 h-4" />
                <span className="text-sm font-medium">新建会话</span>
              </button>

              {sessions.length === 0 ? (
                <div className="text-center py-8">
                  <Clock className="w-8 h-8 mx-auto mb-2" style={{ color: '#374151' }} />
                  <p className="text-sm" style={{ color: '#4B5563' }}>暂无历史会话</p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {sessions.map(s => (
                    <button key={s.id} onClick={() => switchSession(s.id)}
                      className="w-full text-left px-3 py-3 rounded-xl transition-all duration-200 group relative"
                      style={currentSessionId === s.id ? { background: 'rgba(45,212,191,0.08)', border: '1px solid rgba(45,212,191,0.25)' } : { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <div className="flex items-start justify-between gap-2 pr-6">
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium truncate" style={{ color: currentSessionId === s.id ? '#2DD4BF' : '#E5E7EB' }}>
                            {s.title || '新会话'}
                          </p>
                          <p className="text-[11px] mt-0.5" style={{ color: '#6B7280' }}>
                            {s.messageCount} 条消息 · {formatDate(s.updatedAt)}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={e => removeSession(s.id, e)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg hover:bg-white/10">
                        <Trash2 className="w-3 h-3 text-gray-500 hover:text-red-400" />
                      </button>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── 知识库 ── */}
          {activeSection === 'knowledge' && (
            <div className="space-y-3 animate-fadeIn">
              <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept=".pdf,.txt,.md,.docx,.csv,.yaml,.json" />
              <button onClick={() => fileInputRef.current?.click()}
                className="w-full flex flex-col items-center justify-center gap-2 py-6 rounded-xl transition-all duration-200"
                style={{ background: 'rgba(45,212,191,0.04)', border: '1.5px dashed rgba(45,212,191,0.2)' }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(45,212,191,0.08)'; (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(45,212,191,0.4)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(45,212,191,0.04)'; (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(45,212,191,0.2)'; }}>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'rgba(45,212,191,0.1)' }}>
                  <UploadCloud className="w-5 h-5" style={{ color: '#2DD4BF' }} />
                </div>
                <div className="text-center">
                  <p className="text-sm font-medium" style={{ color: '#2DD4BF' }}>上传文档到知识库</p>
                  <p className="text-xs mt-0.5" style={{ color: '#6B7280' }}>PDF · TXT · MD · DOCX · JSON</p>
                </div>
              </button>
              <div className="flex items-center justify-between px-3 py-2 rounded-lg" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                <span className="text-xs" style={{ color: '#6B7280' }}>存储服务</span>
                <span className="text-xs font-mono px-2 py-0.5 rounded-md" style={{ background: 'rgba(59,130,246,0.15)', color: '#60A5FA' }}>七牛云 Kodo</span>
              </div>
              {knowledgeFiles.length === 0 ? (
                <div className="text-center py-8">
                  <Database className="w-8 h-8 mx-auto mb-2" style={{ color: '#374151' }} />
                  <p className="text-sm" style={{ color: '#4B5563' }}>知识库暂无文档</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {knowledgeFiles.map(file => (
                    <div key={file.id} className="flex items-start gap-3 p-3 rounded-xl group transition-all duration-200"
                      style={{ background: file.status === 'error' ? 'rgba(239,68,68,0.06)' : 'rgba(255,255,255,0.03)', border: `1px solid ${file.status === 'error' ? 'rgba(239,68,68,0.2)' : 'rgba(255,255,255,0.06)'}` }}>
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: file.status === 'error' ? 'rgba(239,68,68,0.1)' : 'rgba(45,212,191,0.08)' }}>
                        <FileText className="w-4 h-4" style={{ color: file.status === 'error' ? '#EF4444' : '#2DD4BF' }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate" style={{ color: '#E5E7EB' }} title={file.name}>{file.name}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-xs" style={{ color: '#6B7280' }}>{file.size}</span>
                          <span style={{ color: '#374151' }}>·</span>
                          {file.status === 'uploading' ? (
                            <span className="text-xs flex items-center gap-1" style={{ color: '#60A5FA' }}><TypingDots /><span className="ml-1">上传中</span></span>
                          ) : file.status === 'error' ? (
                            <span className="text-xs" style={{ color: '#EF4444' }}>上传失败</span>
                          ) : (
                            <span className="text-xs flex items-center gap-1" style={{ color: '#10B981' }}><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />已就绪</span>
                          )}
                        </div>
                      </div>
                      <button onClick={() => setKnowledgeFiles(prev => prev.filter(f => f.id !== file.id))}
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-lg hover:bg-white/10">
                        <X className="w-3.5 h-3.5 text-gray-500 hover:text-red-400" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sidebar Footer */}
        <div className="p-4" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <div className="flex items-center gap-2 p-2.5 rounded-xl" style={{ background: 'rgba(255,255,255,0.03)' }}>
            <Zap className="w-4 h-4 flex-shrink-0" style={{ color: '#F59E0B' }} />
            <p className="text-xs flex-1" style={{ color: '#6B7280' }}>配置 · 对话 已云端同步</p>
            <ChevronRight className="w-3.5 h-3.5" style={{ color: '#374151' }} />
          </div>
        </div>
      </div>

      {/* ─── Main Chat Area ─── */}
      <div className="flex-1 flex flex-col min-w-0 relative">

        {/* Header */}
        <header className="flex items-center justify-between px-6 py-4 z-10"
          style={{ background: 'rgba(13,17,23,0.8)', backdropFilter: 'blur(16px)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <div className="flex items-center gap-3">
            <button className="md:hidden p-2 rounded-xl hover:bg-white/5 transition-colors" onClick={() => setIsSidebarOpen(true)}>
              <Menu className="w-5 h-5 text-gray-400" />
            </button>
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0 relative text-2xl"
              style={{ background: 'linear-gradient(135deg, #0FBBAD 0%, #06B6D4 100%)' }}>
              {agentEmoji}
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border-2" style={{ borderColor: '#0D1117' }} />
            </div>
            <div>
              <h1 className="text-base font-semibold text-white leading-tight">{agentName}</h1>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full" style={{ boxShadow: '0 0 6px #34D399' }} />
                <span className="text-xs" style={{ color: '#6B7280' }}>
                  {TONE_OPTIONS.find(t => t.id === agentTone)?.label} · {MODEL_LIST.find(m => m.id === selectedModel)?.name}
                </span>
              </div>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-2">
            {currentSessionId && messages.length > 0 && (
              <button onClick={newSession}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full transition-colors"
                style={{ background: 'rgba(45,212,191,0.06)', color: '#2DD4BF', border: '1px solid rgba(45,212,191,0.15)' }}>
                <Plus className="w-3 h-3" />新会话
              </button>
            )}
          </div>
        </header>

        {/* Error Banner */}
        {serverError && (
          <div className="flex items-center gap-2.5 px-6 py-3 text-sm" style={{ background: 'rgba(239,68,68,0.08)', borderBottom: '1px solid rgba(239,68,68,0.15)', color: '#FCA5A5' }}>
            <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />{serverError}
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-6" style={{ background: '#0D1117' }}>
          <div className="max-w-3xl mx-auto">

            {/* Welcome Screen */}
            {isWelcomeScreen && (
              <div className="flex flex-col items-center justify-center min-h-[60vh] text-center animate-fadeIn">
                <div className="w-20 h-20 rounded-3xl flex items-center justify-center text-5xl mb-5 shadow-2xl"
                  style={{ background: 'linear-gradient(135deg, #0FBBAD 0%, #06B6D4 100%)', boxShadow: '0 0 40px rgba(13,188,173,0.25)' }}>
                  {agentEmoji}
                </div>
                <h2 className="text-2xl font-bold text-white mb-2">{agentName}</h2>
                <p className="text-sm mb-1" style={{ color: '#6B7280' }}>
                  {TONE_OPTIONS.find(t => t.id === agentTone)?.label} · {MODEL_LIST.find(m => m.id === selectedModel)?.name}
                </p>
                {expertiseTags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 justify-center mt-3 mb-6">
                    {expertiseTags.map(tag => (
                      <span key={tag} className="px-2.5 py-1 rounded-lg text-xs font-mono"
                        style={{ background: 'rgba(45,212,191,0.08)', color: '#2DD4BF', border: '1px solid rgba(45,212,191,0.15)' }}>
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                <p className="text-sm mb-6" style={{ color: '#4B5563' }}>你可以直接提问，或从下方选择一个话题开始</p>
                <div className="grid grid-cols-2 gap-2 w-full max-w-lg">
                  {SUGGESTIONS.map(s => (
                    <button key={s} onClick={() => handleSend(s)}
                      className="text-left px-4 py-3 rounded-xl text-sm transition-all duration-200 hover:scale-[1.02]"
                      style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: '#9CA3AF' }}
                      onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(45,212,191,0.3)'; (e.currentTarget as HTMLButtonElement).style.color = '#E5E7EB'; }}
                      onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(255,255,255,0.08)'; (e.currentTarget as HTMLButtonElement).style.color = '#9CA3AF'; }}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Message List */}
            <div className="space-y-6">
              {messages.map(msg => (
                <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
                  style={{ animation: 'fadeSlideIn 0.3s ease both' }}>
                  <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 self-end mb-1 text-base"
                    style={{ background: msg.role === 'user' ? 'rgba(255,255,255,0.08)' : 'linear-gradient(135deg, #0FBBAD 0%, #06B6D4 100%)', border: msg.role === 'user' ? '1px solid rgba(255,255,255,0.1)' : 'none' }}>
                    {msg.role === 'user' ? <User className="w-4 h-4 text-gray-300" /> : <span>{agentEmoji}</span>}
                  </div>
                  <div className="flex flex-col gap-1 max-w-[80%]" style={{ alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                    <div className="px-4 py-3 rounded-2xl text-sm leading-relaxed"
                      style={msg.role === 'user' ? {
                        background: 'linear-gradient(135deg, rgba(45,212,191,0.15) 0%, rgba(6,182,212,0.15) 100%)',
                        border: '1px solid rgba(45,212,191,0.2)', color: '#E5E7EB', borderBottomRightRadius: '6px',
                      } : {
                        background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
                        color: '#D1D5DB', borderBottomLeftRadius: '6px',
                      }}>
                      <MessageContent content={msg.content} />
                    </div>
                    <span className="text-xs px-1" style={{ color: '#374151' }}>{formatTime(msg.timestamp)}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Loading */}
            {isLoading && (
              <div className="flex gap-3 mt-6">
                <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 self-end mb-1 text-base"
                  style={{ background: 'linear-gradient(135deg, #0FBBAD 0%, #06B6D4 100%)' }}>
                  {agentEmoji}
                </div>
                <div className="px-4 py-3.5 rounded-2xl rounded-bl-md" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <div className="flex items-center gap-3">
                    <TypingDots />
                    <span className="text-sm" style={{ color: '#6B7280' }}>正在思考...</span>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input Area */}
        <div className="px-4 py-4" style={{ background: 'rgba(13,17,23,0.95)', backdropFilter: 'blur(16px)', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <div className="max-w-3xl mx-auto">
            <div className="flex items-end gap-3 p-3 rounded-2xl transition-all duration-300"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}
              onFocusCapture={e => { (e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(45,212,191,0.3)'; (e.currentTarget as HTMLDivElement).style.boxShadow = '0 0 0 3px rgba(45,212,191,0.06)'; }}
              onBlurCapture={e => { (e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(255,255,255,0.08)'; (e.currentTarget as HTMLDivElement).style.boxShadow = 'none'; }}>
              <textarea ref={textareaRef} value={input} onChange={e => setInput(e.target.value)} onKeyDown={handleKeyPress}
                placeholder={`向 ${agentName} 提问... (Shift+Enter 换行)`} rows={1}
                className="flex-1 bg-transparent border-none outline-none resize-none text-sm leading-relaxed"
                style={{ color: '#E5E7EB', caretColor: '#2DD4BF', minHeight: '44px', maxHeight: '128px' }} />
              <button onClick={() => handleSend()} disabled={!input.trim() || isLoading}
                className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ background: input.trim() && !isLoading ? 'linear-gradient(135deg, #0FBBAD 0%, #06B6D4 100%)' : 'rgba(255,255,255,0.06)', boxShadow: input.trim() && !isLoading ? '0 4px 15px rgba(13,188,173,0.3)' : 'none' }}
                onMouseEnter={e => { if (input.trim() && !isLoading) (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1.05)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1)'; }}>
                <Send className="w-4 h-4" style={{ color: input.trim() && !isLoading ? 'white' : '#4B5563' }} />
              </button>
            </div>
            <div className="flex items-center justify-center gap-5 mt-2.5">
              <span className="flex items-center gap-1.5 text-xs" style={{ color: '#374151' }}>
                <MessageSquare className="w-3 h-3" />{agentName}
              </span>
              <span style={{ color: '#1F2937' }}>·</span>
              <span className="text-xs" style={{ color: '#374151' }}>Enter 发送 · Shift+Enter 换行</span>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes fadeSlideIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        .animate-fadeIn { animation: fadeIn 0.2s ease both; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.08); border-radius: 2px; }
        ::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.15); }
        textarea::placeholder { color: #4B5563; }
        input::placeholder { color: #4B5563; }
      `}</style>
    </div>
  );
}
