import express from 'express';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

// Load environment variables from .env
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '10mb' }));

// File-based User Database initialization
const USERS_FILE = path.join(__dirname, 'users.json');

function readUsers() {
  try {
    if (!fs.existsSync(USERS_FILE)) {
      const defaultUsers = [
        {
          username: 'admin',
          password: 'admin',
          display_name: 'Администратор',
          role: 'admin'
        }
      ];
      fs.writeFileSync(USERS_FILE, JSON.stringify(defaultUsers, null, 2), 'utf-8');
      return defaultUsers;
    }
    const data = fs.readFileSync(USERS_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading users database, returning empty list:', error);
    return [];
  }
}

function writeUsers(users: any[]) {
  try {
    fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf-8');
  } catch (error) {
    console.error('Error writing to users database:', error);
  }
}

// User Registration endpoint
app.post('/api/auth/register', (req, res) => {
  const { username, password, display_name, role } = req.body;

  if (!username || !password || !display_name || !role) {
    return res.status(400).json({ success: false, error: 'Все поля (логин, пароль, имя, роль) обязательны для заполнения.' });
  }

  const users = readUsers();
  const lowerUsername = username.toLowerCase().trim();

  const userExists = users.some((u: any) => u.username.toLowerCase().trim() === lowerUsername);
  if (userExists) {
    return res.status(400).json({ success: false, error: 'Пользователь с таким логином уже зарегистрирован.' });
  }

  const newUser = {
    username: lowerUsername,
    password, // Plain text simple authentication for hackathon MVP ease of use
    display_name: display_name.trim(),
    role: role // 'annotator' | 'verifier' | 'admin'
  };

  users.push(newUser);
  writeUsers(users);

  res.status(201).json({
    success: true,
    user: {
      username: newUser.username,
      display_name: newUser.display_name,
      role: newUser.role
    }
  });
});

// User Login endpoint
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ success: false, error: 'Пожалуйста, введите логин и пароль.' });
  }

  const users = readUsers();
  const targetUsername = username.toLowerCase().trim();

  const user = users.find((u: any) => u.username.toLowerCase().trim() === targetUsername && u.password === password);

  if (!user) {
    return res.status(401).json({ success: false, error: 'Неверный логин или пароль.' });
  }

  res.json({
    success: true,
    user: {
      username: user.username,
      display_name: user.display_name,
      role: user.role
    }
  });
});

// Lazy initialization of Gemini API Client
let aiClient: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key || key === 'MY_GEMINI_API_KEY') {
      console.warn('GEMINI_API_KEY is not set or using placeholder. AI features will fallback to client-side rule simulation.');
    }
    // GoogleGenAI requires config with apiKey
    aiClient = new GoogleGenAI({ apiKey: key || '' });
  }
  return aiClient;
}

// AI Assistant endpoint
app.post('/api/gemini/analyze', async (req, res) => {
  const { text, context, glossary, taskType } = req.body;

  try {
    const client = getAiClient();
    const apiKey = process.env.GEMINI_API_KEY;
    
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      return res.status(200).json({
        success: false,
        error: 'API key is not configured. Please add your GEMINI_API_KEY in the Secrets panel.',
        mockResponse: simulateLocalAiFix(text, taskType, glossary)
      });
    }

    let prompt = '';
    if (taskType === 'grammar') {
      prompt = `You are an expert audio transcription corrector for the "gecko-next" tool.
Your task is to correct grammar, casing, punctuation, and typos in the transcript segment.
The transcript segment is: "${text}"

RULES:
1. Capitalize the first letter of the sentence.
2. Maintain proper punctuation.
3. Keep filler words/parasite words (e.g. "угу", "э-э", "ну", "типа", "вообще") because speech annotators must preserve them as per project rules.
4. Correct spelling of technical terms if they appear in this glossary: ${JSON.stringify(glossary)}.
5. Keep names capitalized.
6. Provide ONLY the corrected text. Do not write any explanations, quotes, or wrappers.`;
    } else if (taskType === 'split_suggest') {
      prompt = `You are an expert audio transcription segmentation helper.
Analyze this transcript and suggest logical split points if it's too long or has natural pauses:
"${text}"
If it looks fine, return "Keep as single segment". Otherwise suggest where to split (just return the text parts, separated by " | ").`;
    } else if (taskType === 'check_rules') {
      prompt = `You are an automated quality control bot for a speech annotation project.
Analyze this text segment: "${text}"
With this terminology glossary: ${JSON.stringify(glossary)}

Perform the following checks:
1. Are there technical terms or brand names misspelled? (Check capitalization like TATLIN, VEGMAN, UNIFIED, BACKUP, FLEX, ARCHIVE, SSD'шник, IP'шник, API'шный).
2. Are numbers/years formatted as words instead of numbers (e.g., "две тысячи двадцать шестой" instead of "2026")? Note: annotations usually require spoken words to be expanded as text, but verify if there's any mixed formats.
3. Check for raw English words that should have transliteration/slang endings (e.g., "SSD-шник" instead of just "SSD").
4. Are there trailing spaces or weird characters?

Return a short list of found issues (bullet points, in Russian). If everything is perfect, return "No issues found".`;
    } else {
      prompt = `Analyze and polish this transcription segment: "${text}". Provide ONLY the polished text.`;
    }

    const response = await client.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
    });

    res.json({
      success: true,
      text: response.text?.trim() || text
    });
  } catch (error: any) {
    console.error('Error calling Gemini API:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Error occurred while calling Gemini API',
      mockResponse: simulateLocalAiFix(text, taskType, glossary)
    });
  }
});

// Mock/Fallback AI helpers to ensure 100% stable offline demo
function simulateLocalAiFix(text: string, taskType: string, glossary: string[] = []): string {
  if (!text) return '';
  let result = text.trim();
  
  if (taskType === 'grammar') {
    // Basic automatic fixes
    if (result.length > 0) {
      result = result.charAt(0).toUpperCase() + result.slice(1);
    }
    // Capitalize glossary terms
    const defaultTerms = ['tatlin', 'vegman', 'unified', 'backup', 'flex', 'archive', 'ssd', 'ip', 'api'];
    const activeGlossary = glossary.length > 0 ? glossary : defaultTerms;
    
    activeGlossary.forEach(term => {
      const escaped = term.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
      result = result.replace(regex, term.toUpperCase());
    });
    
    return result;
  }
  
  if (taskType === 'check_rules') {
    const issues: string[] = [];
    if (text && text.charAt(0) !== text.charAt(0).toUpperCase()) {
      issues.push('- Предложение должно начинаться с заглавной буквы.');
    }
    const hasEnglish = /[a-zA-Z]/.test(text);
    if (hasEnglish) {
      issues.push('- Обнаружена латиница. По инструкции технические термины и жаргонизмы рекомендуется писать на русском с суффиксами (например: SSD\'шник, API\'шный) или строго сверять со словарем.');
    }
    if (text.includes('  ')) {
      issues.push('- Обнаружены лишние двойные пробелы.');
    }
    if (issues.length === 0) {
      return 'Ошибок в тексте не обнаружено (локальная проверка).';
    }
    return issues.join('\n');
  }
  
  return text;
}

// In production, serve the built frontend assets
const isProd = process.env.NODE_ENV === 'production' || fs.existsSync(path.join(__dirname, 'dist'));

if (isProd) {
  const distPath = path.join(__dirname, 'dist');
  console.log(`Starting in PRODUCTION mode, serving static files from: ${distPath}`);
  app.use(express.static(distPath));
  
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
} else {
  console.log('Starting in DEVELOPMENT mode with Vite Middleware...');
  // Programmatically launch Vite in middleware mode
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  
  app.use(vite.middlewares);
}

const PORT = 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`gecko-next server is listening on http://0.0.0.0:${PORT}`);
});
