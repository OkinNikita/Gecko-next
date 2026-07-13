import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  Volume1,
  VolumeX,
  Plus,
  Scissors,
  GitMerge,
  Trash2,
  CheckCircle,
  AlertTriangle,
  Search,
  Upload,
  Download,
  BookOpen,
  Settings,
  User,
  Check,
  X,
  ChevronRight,
  ChevronLeft,
  Activity,
  Clock,
  ArrowRight,
  History,
  BarChart2,
  Users,
  Sparkles,
  CheckSquare,
  Square,
  FileText,
  Info,
  Sliders,
  HelpCircle,
  LogOut
} from 'lucide-react';
import { Auth } from './components/Auth';

// --- DATA STRUCTURES & INTERFACES ---
interface Segment {
  id: string;
  start_time: number; // in seconds
  end_time: number;   // in seconds
  text: string;
  speaker_id: string;
  status: 'unchecked' | 'checked' | 'disputed' | 'crosstalk';
  confidence?: number; // 0.0 - 1.0 ASR confidence
  comments?: Array<{
    id: string;
    author: string;
    text: string;
    timestamp: string;
  }>;
}

interface Speaker {
  id: string;
  display_name: string;
  color: string;
}

interface GlossaryTerm {
  id: string;
  value: string;
  normalized_value: string;
  type: 'technical' | 'brand' | 'abbreviation' | 'other';
  status: 'new' | 'checking' | 'approved' | 'rejected';
  comment?: string;
}

interface AuditLogEntry {
  id: string;
  timestamp: string;
  user: string;
  role: string;
  action: string;
  details: string;
}

// --- INITIAL CONSTANTS & DEMO DATA ---
const DEFAULT_SPEAKERS: Speaker[] = [
  { id: 'spk_1', display_name: 'Константин (Разработчик)', color: '#10b981' }, // emerald-500
  { id: 'spk_2', display_name: 'Ольга (Архитектор)', color: '#3b82f6' },      // blue-500
  { id: 'spk_3', display_name: 'Системный Диктор', color: '#8b5cf6' },       // purple-500
];

const INITIAL_GLOSSARY: GlossaryTerm[] = [
  { id: 't_1', value: 'TATLIN', normalized_value: 'Татлин', type: 'brand', status: 'approved', comment: 'Линейка СХД' },
  { id: 't_2', value: 'VEGMAN', normalized_value: 'Вегман', type: 'brand', status: 'approved', comment: 'Серверная платформа' },
  { id: 't_3', value: 'UNIFIED', normalized_value: 'Юнифайд', type: 'technical', status: 'approved', comment: 'Тип хранилища' },
  { id: 't_4', value: 'BACKUP', normalized_value: 'Бэкап', type: 'technical', status: 'approved', comment: 'Резервное копирование' },
  { id: 't_5', value: "SSD'шник", normalized_value: 'ссдшник', type: 'technical', status: 'checking', comment: 'Разговорный сленг' },
  { id: 't_6', value: "API'шный", normalized_value: 'апишный', type: 'technical', status: 'new', comment: 'Жаргонизм' },
  { id: 't_7', value: 'CI/CD', normalized_value: 'сиайсиди', type: 'technical', status: 'approved', comment: 'Пайплайн развертывания' },
];

const INITIAL_SEGMENTS: Segment[] = [
  {
    id: 'seg_1',
    start_time: 1.20,
    end_time: 5.80,
    text: 'всем привет сегодня мы тестируем новую серверную платформу VEGMAN',
    speaker_id: 'spk_1',
    status: 'unchecked',
    confidence: 0.94,
    comments: []
  },
  {
    id: 'seg_2',
    start_time: 6.10,
    end_time: 11.50,
    text: 'Да, Костя. И еще важно проверить интеграцию с СХД tatlin в режиме UNIFIED.',
    speaker_id: 'spk_2',
    status: 'unchecked',
    confidence: 0.78,
    comments: [
      { id: 'c_1', author: 'Верификатор', text: 'Обрати внимание на написание tatlin с маленькой буквы', timestamp: '12.07.2026 13:45' }
    ]
  },
  {
    id: 'seg_3',
    start_time: 11.30, // Intentionally overlapping with seg_2
    end_time: 14.20,
    text: 'Конечно, бэкап настроен, все SSD\'шники работают стабильно.',
    speaker_id: 'spk_1',
    status: 'unchecked',
    confidence: 0.85,
    comments: []
  },
  {
    id: 'seg_4',
    start_time: 15.00,
    end_time: 19.90,
    text: 'отлично! тогда давай запустим пайплайн через наш CI/CD и посмотрим на логи.',
    speaker_id: 'spk_2',
    status: 'unchecked',
    confidence: 0.91,
    comments: []
  },
  {
    id: 'seg_5',
    start_time: 20.40,
    end_time: 22.10,
    text: '', // Empty text warning trigger
    speaker_id: 'spk_3',
    status: 'unchecked',
    confidence: 0.50,
    comments: []
  }
];

export default function App() {
  // --- STATE ---
  const [currentUser, setCurrentUser] = useState<{
    username: string;
    display_name: string;
    role: 'annotator' | 'verifier' | 'admin';
  } | null>(() => {
    const saved = localStorage.getItem('gecko_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [role, setRole] = useState<'annotator' | 'verifier' | 'admin'>(() => {
    const saved = localStorage.getItem('gecko_user');
    if (saved) {
      try {
        const u = JSON.parse(saved);
        return u.role;
      } catch (e) {}
    }
    return 'annotator';
  });

  const handleLoginSuccess = (user: { username: string; display_name: string; role: 'annotator' | 'verifier' | 'admin' }) => {
    setCurrentUser(user);
    localStorage.setItem('gecko_user', JSON.stringify(user));
    setRole(user.role);
    setTimeout(() => {
      addAuditLog('Вход в систему', `Пользователь ${user.display_name} успешно вошел в систему.`);
    }, 100);
  };

  const handleLogout = () => {
    addAuditLog('Выход из системы', `Пользователь ${currentUser?.display_name || ''} вышел из системы`);
    setCurrentUser(null);
    localStorage.removeItem('gecko_user');
  };

  const [taskStatus, setTaskStatus] = useState<string>('В работе'); // Новая, Назначена, В работе, На проверке, На доработке, Принята, Выгружена
  const [segments, setSegments] = useState<Segment[]>(() => {
    const saved = localStorage.getItem('gecko_segments');
    return saved ? JSON.parse(saved) : INITIAL_SEGMENTS;
  });
  const [speakers, setSpeakers] = useState<Speaker[]>(() => {
    const saved = localStorage.getItem('gecko_speakers');
    return saved ? JSON.parse(saved) : DEFAULT_SPEAKERS;
  });
  const [glossary, setGlossary] = useState<GlossaryTerm[]>(() => {
    const saved = localStorage.getItem('gecko_glossary');
    return saved ? JSON.parse(saved) : INITIAL_GLOSSARY;
  });
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [activeSegmentId, setActiveSegmentId] = useState<string>(INITIAL_SEGMENTS[0].id);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Media playback states
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(30.0); // Default duration for mock mode
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [loopSegment, setLoopSegment] = useState(false);
  const [synthSound, setSynthSound] = useState(true); // Generates quiet pleasant synth beeps in mock mode
  const [zoomLevel, setZoomLevel] = useState(1.0); // Waveform zoom
  const [volume, setVolume] = useState(1.0); // Volume level from 0.0 to 1.0
  
  // Real file storage (Object URLs)
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [isAudioOnly, setIsAudioOnly] = useState(true);
  const [audioPeaks, setAudioPeaks] = useState<number[]>([]);
  const [isDecodingAudio, setIsDecodingAudio] = useState(false);

  // Undo/Redo Version History Stack
  const [historyStack, setHistoryStack] = useState<Segment[][]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  // Interactive dialogs/modals
  const [showHotkeysModal, setShowHotkeysModal] = useState(false);
  const [newTermValue, setNewTermValue] = useState('');
  const [newTermType, setNewTermType] = useState<'technical' | 'brand' | 'abbreviation' | 'other'>('technical');
  const [newTermComment, setNewTermComment] = useState('');

  // Checklist states
  const [checklist, setChecklist] = useState<Record<string, boolean>>({
    listenToEnd: false,
    allSegmentsChecked: false,
    boundariesCorrected: false,
    crosstalksProcessed: false,
    glossaryVerified: false,
    noEmptySegments: false
  });

  // AI Helper states
  const [aiLoading, setAiLoading] = useState(false);
  const [aiReport, setAiReport] = useState<string | null>(null);
  const [aiNotification, setAiNotification] = useState<string | null>(null);

  // References
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const waveformCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [scrollLeft, setScrollLeft] = useState(0);
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setScrollLeft(e.currentTarget.scrollLeft);
  };
  const animFrameIdRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  const activeSegment = useMemo(() => {
    return segments.find(s => s.id === activeSegmentId) || segments[0];
  }, [segments, activeSegmentId]);

  // --- LOCAL PERSISTENCE & HISTORY ACTION LOGGER ---
  const saveState = (newSegments: Segment[], logAction?: string, logDetails?: string) => {
    setSegments(newSegments);
    localStorage.setItem('gecko_segments', JSON.stringify(newSegments));
    
    // Add to undo/redo history
    const updatedHistory = historyStack.slice(0, historyIndex + 1);
    updatedHistory.push(JSON.parse(JSON.stringify(newSegments)));
    setHistoryStack(updatedHistory);
    setHistoryIndex(updatedHistory.length - 1);

    if (logAction) {
      addAuditLog(logAction, logDetails || '');
    }
  };

  const addAuditLog = (action: string, details: string) => {
    const entry: AuditLogEntry = {
      id: 'log_' + Date.now() + Math.random().toString(36).substr(2, 4),
      timestamp: new Date().toLocaleTimeString('ru-RU') + ' ' + new Date().toLocaleDateString('ru-RU'),
      user: currentUser 
        ? `${currentUser.display_name} (${role === 'annotator' ? 'Разметчик' : role === 'verifier' ? 'Верификатор' : 'Администратор'})`
        : (role === 'annotator' ? 'Иван (Разметчик)' : role === 'verifier' ? 'Светлана (Верификатор)' : 'Админ (Администратор)'),
      role: role.toUpperCase(),
      action,
      details
    };
    setAuditLogs(prev => [entry, ...prev]);
  };

  // On first load, seed first history point and initialize audit logs
  useEffect(() => {
    setHistoryStack([JSON.parse(JSON.stringify(segments))]);
    setHistoryIndex(0);
    addAuditLog('Инициализация', 'Платформа успешно запущена, загружен проект «Gecko Next MVP»');
  }, []);

  // Sync state changes to localStorage
  useEffect(() => {
    localStorage.setItem('gecko_speakers', JSON.stringify(speakers));
  }, [speakers]);

  useEffect(() => {
    localStorage.setItem('gecko_glossary', JSON.stringify(glossary));
  }, [glossary]);

  // --- AUDIO DECODING FOR REAL MP4/MP3 UPLOAD ---
  useEffect(() => {
    if (!mediaFile) {
      setAudioPeaks([]);
      return;
    }

    setIsDecodingAudio(true);
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const fileReader = new FileReader();

    fileReader.onload = async (e) => {
      try {
        const arrayBuffer = e.target?.result as ArrayBuffer;
        if (!arrayBuffer) return;
        const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
        
        // Downsample to draw 400 peaks for the waveform
        const numPeaks = 400;
        const channelData = audioBuffer.getChannelData(0);
        const step = Math.ceil(channelData.length / numPeaks);
        const peaks: number[] = [];

        for (let i = 0; i < numPeaks; i++) {
          let max = 0;
          for (let j = 0; j < step; j++) {
            const val = Math.abs(channelData[i * step + j]);
            if (val > max) max = val;
          }
          peaks.push(max);
        }

        // Normalize peaks
        const maxPeak = Math.max(...peaks) || 1;
        const normalized = peaks.map(p => p / maxPeak);
        
        setAudioPeaks(normalized);
        setDuration(audioBuffer.duration);
        addAuditLog('Декодирование файла', `Успешно декодирована аудиодорожка. Длительность: ${audioBuffer.duration.toFixed(2)}с`);
      } catch (err) {
        console.error('Audio decoding failed', err);
        // Fallback to random/mock peaks if decoding fails (e.g. video only, codec mismatch)
        generateMockPeaks();
      } finally {
        setIsDecodingAudio(false);
        audioCtx.close();
      }
    };

    fileReader.readAsArrayBuffer(mediaFile);
  }, [mediaFile]);

  const generateMockPeaks = () => {
    const peaks: number[] = [];
    for (let i = 0; i < 400; i++) {
      // Create some beautiful structured pseudo-random waves
      const noise = Math.random() * 0.15;
      const baseWave = Math.sin(i / 10) * Math.cos(i / 30) * 0.6 + 0.4;
      peaks.push(Math.max(0.1, baseWave * (0.6 + noise)));
    }
    setAudioPeaks(peaks);
  };

  // If no file loaded, generate mock peaks once
  useEffect(() => {
    if (!mediaFile) {
      generateMockPeaks();
    }
  }, [mediaFile]);

  // --- PLAYBACK CONTROL & SYNTHESIS SYNC ---
  const activeMediaRef = () => {
    return isAudioOnly ? audioRef.current : videoRef.current;
  };

  useEffect(() => {
    const media = activeMediaRef();
    if (!media) return;
    media.playbackRate = playbackRate;
  }, [playbackRate, isAudioOnly, mediaUrl]);

  useEffect(() => {
    const media = activeMediaRef();
    if (media) {
      media.volume = volume;
    }
  }, [volume, isAudioOnly, mediaUrl, currentTime]);

  // Animation frame loop to track currentTime
  useEffect(() => {
    const updateTime = () => {
      const media = activeMediaRef();
      let currentVal = 0;
      
      if (media && mediaUrl) {
        currentVal = media.currentTime;
      } else {
        // Mock mode timeline timer
        if (isPlaying) {
          const now = performance.now();
          const elapsed = (now - lastTimeRef.current) / 1000 * playbackRate;
          lastTimeRef.current = now;
          
          setCurrentTime(prev => {
            let next = prev + elapsed;
            if (next >= duration) {
              if (loopSegment && activeSegment) {
                return activeSegment.start_time;
              }
              setIsPlaying(false);
              return 0;
            }
            return next;
          });
        }
      }

      if (media && mediaUrl) {
        setCurrentTime(media.currentTime);
        if (media.paused && isPlaying) {
          setIsPlaying(false);
        }
      }

      // Loop current segment if enabled
      if (loopSegment && activeSegment) {
        const time = media && mediaUrl ? media.currentTime : currentVal;
        if (time >= activeSegment.end_time || time < activeSegment.start_time) {
          seekTo(activeSegment.start_time);
        }
      }

      // Synth Beeps during mock mode speech segments (super cool visual demo feedback)
      if (isPlaying && !mediaUrl && synthSound) {
        const time = media && mediaUrl ? media.currentTime : currentVal;
        const isCurrentlySpeaking = segments.some(s => time >= s.start_time && time <= s.end_time && s.text.trim() !== '');
        if (isCurrentlySpeaking && Math.floor(time * 8) % 2 === 0) {
          // Play a light pleasant click or frequency sweep using Web Audio API
          triggerProceduralSynth();
        }
      }

      animFrameIdRef.current = requestAnimationFrame(updateTime);
    };

    if (isPlaying) {
      lastTimeRef.current = performance.now();
      animFrameIdRef.current = requestAnimationFrame(updateTime);
    } else {
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    }

    return () => {
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    };
  }, [isPlaying, mediaUrl, isAudioOnly, loopSegment, activeSegmentId, synthSound, duration]);

  // Audio Context synth beep generator
  const triggerProceduralSynth = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(150 + Math.random() * 80, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.005 * volume, audioCtx.currentTime); // scaled by volume
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.08);
      
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.08);
    } catch (e) {
      // Ignored
    }
  };

  const togglePlay = () => {
    const media = activeMediaRef();
    if (media && mediaUrl) {
      if (isPlaying) {
        media.pause();
        setIsPlaying(false);
      } else {
        media.play().catch(e => console.error(e));
        setIsPlaying(true);
      }
    } else {
      setIsPlaying(!isPlaying);
    }
  };

  const seekTo = (seconds: number) => {
    const cleanSeconds = Math.max(0, Math.min(duration, parseFloat(seconds.toFixed(2))));
    setCurrentTime(cleanSeconds);
    const media = activeMediaRef();
    if (media && mediaUrl) {
      media.currentTime = cleanSeconds;
    }
  };

  // --- AUTOMATIC QUALITY CONTROL ENGINE (QC) ---
  const activeSegmentErrors = useMemo(() => {
    if (!activeSegment) return [];
    const errors: string[] = [];

    if (!activeSegment.text || activeSegment.text.trim() === '') {
      errors.push('Ошибка: Текст сегмента отсутствует (пустой сегмент).');
    } else {
      // Rule checks
      if (activeSegment.text[0] !== activeSegment.text[0].toUpperCase()) {
        errors.push('Предупреждение: Текст должен начинаться с заглавной буквы.');
      }
      
      // Check glossary misspelling
      glossary.forEach(term => {
        const regex = new RegExp(`\\b${term.value}\\b`, 'gi');
        if (regex.test(activeSegment.text)) {
          // If term found, verify exact capitalization match
          if (!activeSegment.text.includes(term.value)) {
            errors.push(`Внимание: Термин "${term.value}" написан некорректно (проверьте регистр).`);
          }
        }
      });

      // English words check (should use Russian slang or glossary check)
      const hasEnglish = /[a-zA-Z]/.test(activeSegment.text);
      if (hasEnglish) {
        const glossaryWords = glossary.map(g => g.value.toLowerCase());
        const words = activeSegment.text.match(/[a-zA-Z]+/g) || [];
        const nonGlossaryEnglish = words.filter(w => !glossaryWords.includes(w.toLowerCase()));
        if (nonGlossaryEnglish.length > 0) {
          errors.push(`Обнаружены незарегистрированные латинские символы: "${nonGlossaryEnglish.join(', ')}".`);
        }
      }
    }

    // Interval checks
    const segmentDuration = activeSegment.end_time - activeSegment.start_time;
    if (segmentDuration < 0.5) {
      errors.push('Ошибка: Слишком короткий сегмент (менее 0.5с).');
    }
    if (segmentDuration > 15.0) {
      errors.push('Предупреждение: Слишком длинный сегмент (более 15с). Рекомендуется разделить.');
    }

    // Overlap checks
    const hasOverlap = segments.some(s => 
      s.id !== activeSegment.id && 
      ((activeSegment.start_time >= s.start_time && activeSegment.start_time < s.end_time) ||
       (activeSegment.end_time > s.start_time && activeSegment.end_time <= s.end_time))
    );
    if (hasOverlap) {
      errors.push('Внимание: Обнаружено перекрытие (crosstalk) с другим речевым сегментом.');
    }

    return errors;
  }, [activeSegment, segments, glossary]);

  // Overall statistics for admin dashboard and reports
  const projectStats = useMemo(() => {
    let totalSpeechDuration = 0;
    let emptyCount = 0;
    let overlapCount = 0;
    let checkedCount = 0;
    
    segments.forEach(s => {
      totalSpeechDuration += (s.end_time - s.start_time);
      if (!s.text || s.text.trim() === '') emptyCount++;
      if (s.status === 'checked') checkedCount++;

      // Check overlap
      const overlap = segments.some(other => 
        other.id !== s.id && 
        ((s.start_time >= other.start_time && s.start_time < other.end_time) ||
         (s.end_time > other.start_time && s.end_time <= other.end_time))
      );
      if (overlap) overlapCount++;
    });

    const completionPercent = Math.round((checkedCount / segments.length) * 100) || 0;
    const baseQualityScore = 100 - (emptyCount * 15) - (overlapCount * 5);
    const qualityScore = Math.max(20, Math.min(100, baseQualityScore));

    return {
      totalSpeechDuration: parseFloat(totalSpeechDuration.toFixed(2)),
      emptyCount,
      overlapCount,
      checkedCount,
      completionPercent,
      qualityScore,
      totalCount: segments.length
    };
  }, [segments]);

  // --- ACTIONS: SEGMENT EDITING ---
  const updateActiveText = (val: string) => {
    const updated = segments.map(s => {
      if (s.id === activeSegmentId) {
        return { ...s, text: val };
      }
      return s;
    });
    saveState(updated);
  };

  const updateActiveSpeaker = (speakerId: string) => {
    const updated = segments.map(s => {
      if (s.id === activeSegmentId) {
        return { ...s, speaker_id: speakerId };
      }
      return s;
    });
    saveState(updated, 'Смена спикера', `Для сегмента #${activeSegmentId} установлен спикер: ${speakerId}`);
  };

  const updateActiveTimes = (start: number, end: number) => {
    const cleanStart = parseFloat(Math.max(0, start).toFixed(2));
    const cleanEnd = parseFloat(Math.min(duration, Math.max(cleanStart + 0.1, end)).toFixed(2));

    const updated = segments.map(s => {
      if (s.id === activeSegmentId) {
        return { ...s, start_time: cleanStart, end_time: cleanEnd };
      }
      return s;
    });
    setSegments(updated);
    localStorage.setItem('gecko_segments', JSON.stringify(updated));
  };

  const deleteSegment = (id: string) => {
    const target = segments.find(s => s.id === id);
    if (!target) return;
    const filtered = segments.filter(s => s.id !== id);
    saveState(filtered, 'Удаление сегмента', `Удален сегмент в интервале ${target.start_time}с - ${target.end_time}с`);
    if (activeSegmentId === id && filtered.length > 0) {
      setActiveSegmentId(filtered[0].id);
    }
  };

  const splitSegment = () => {
    if (!activeSegment) return;
    const midTime = parseFloat(((activeSegment.start_time + activeSegment.end_time) / 2).toFixed(2));
    
    const firstHalfText = activeSegment.text.split(' ').slice(0, Math.ceil(activeSegment.text.split(' ').length / 2)).join(' ');
    const secondHalfText = activeSegment.text.split(' ').slice(Math.ceil(activeSegment.text.split(' ').length / 2)).join(' ');

    const newSegId = 'seg_' + Date.now();
    const splitSegs: Segment[] = [];
    
    segments.forEach(s => {
      if (s.id === activeSegmentId) {
        splitSegs.push({
          ...s,
          end_time: midTime,
          text: firstHalfText || 'Первая половина'
        });
        splitSegs.push({
          id: newSegId,
          start_time: midTime,
          end_time: s.end_time,
          text: secondHalfText || 'Вторая половина',
          speaker_id: s.speaker_id,
          status: 'unchecked',
          confidence: s.confidence,
          comments: []
        });
      } else {
        splitSegs.push(s);
      }
    });

    // Sort chronologically
    splitSegs.sort((a, b) => a.start_time - b.start_time);
    saveState(splitSegs, 'Разделение сегмента', `Разделен сегмент #${activeSegmentId} на отметке ${midTime}с`);
    setActiveSegmentId(newSegId);
  };

  const mergeWithNext = () => {
    if (!activeSegment) return;
    const sorted = [...segments].sort((a, b) => a.start_time - b.start_time);
    const activeIndex = sorted.findIndex(s => s.id === activeSegmentId);
    
    if (activeIndex === -1 || activeIndex === sorted.length - 1) {
      setAiNotification('Не найден следующий сегмент для слияния.');
      setTimeout(() => setAiNotification(null), 3000);
      return;
    }

    const nextSeg = sorted[activeIndex + 1];
    const mergedText = (activeSegment.text + ' ' + nextSeg.text).trim();
    
    const mergedSegs = segments.map(s => {
      if (s.id === activeSegmentId) {
        return {
          ...s,
          end_time: nextSeg.end_time,
          text: mergedText
        };
      }
      return s;
    }).filter(s => s.id !== nextSeg.id);

    saveState(mergedSegs, 'Слияние сегментов', `Слит сегмент #${activeSegmentId} с последующим #${nextSeg.id}`);
    setAiNotification('Сегменты успешно объединены.');
    setTimeout(() => setAiNotification(null), 3000);
  };

  const createNewSegment = () => {
    const newId = 'seg_' + Date.now();
    const lastSeg = segments[segments.length - 1];
    const start = lastSeg ? Math.min(duration - 2.0, lastSeg.end_time + 0.5) : 0;
    const end = Math.min(duration, start + 3.0);

    const newSeg: Segment = {
      id: newId,
      start_time: parseFloat(start.toFixed(2)),
      end_time: parseFloat(end.toFixed(2)),
      text: 'Новый речевой сегмент',
      speaker_id: 'spk_1',
      status: 'unchecked',
      confidence: 1.0,
      comments: []
    };

    const updated = [...segments, newSeg].sort((a, b) => a.start_time - b.start_time);
    saveState(updated, 'Создание сегмента', `Создан новый сегмент в интервале ${newSeg.start_time}с - ${newSeg.end_time}с`);
    setActiveSegmentId(newId);
    seekTo(newSeg.start_time);
  };

  // Play single segment helper
  const playActiveSegmentOnly = () => {
    if (!activeSegment) return;
    seekTo(activeSegment.start_time);
    if (!isPlaying) togglePlay();
  };

  // Play segment with 0.5s pre-padding
  const playActiveWithPadding = () => {
    if (!activeSegment) return;
    const startWithPadding = Math.max(0, activeSegment.start_time - 0.5);
    seekTo(startWithPadding);
    if (!isPlaying) togglePlay();
  };

  // --- UNDO / REDO ---
  const handleUndo = () => {
    if (historyIndex > 0) {
      const prevIdx = historyIndex - 1;
      setHistoryIndex(prevIdx);
      setSegments(historyStack[prevIdx]);
      localStorage.setItem('gecko_segments', JSON.stringify(historyStack[prevIdx]));
      addAuditLog('Отмена действия', 'Откат изменений на одну версию назад');
    }
  };

  const handleRedo = () => {
    if (historyIndex < historyStack.length - 1) {
      const nextIdx = historyIndex + 1;
      setHistoryIndex(nextIdx);
      setSegments(historyStack[nextIdx]);
      localStorage.setItem('gecko_segments', JSON.stringify(historyStack[nextIdx]));
      addAuditLog('Повтор действия', 'Применение отмененных изменений');
    }
  };

  // --- HOTKEYS CONTROLLER ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is editing inputs
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'Tab') {
        e.preventDefault();
        // Go to next segment
        const sorted = [...segments].sort((a, b) => a.start_time - b.start_time);
        const idx = sorted.findIndex(s => s.id === activeSegmentId);
        if (e.shiftKey) {
          // Prev segment
          if (idx > 0) {
            setActiveSegmentId(sorted[idx - 1].id);
            seekTo(sorted[idx - 1].start_time);
          }
        } else {
          // Next segment
          if (idx < sorted.length - 1) {
            setActiveSegmentId(sorted[idx + 1].id);
            seekTo(sorted[idx + 1].start_time);
          }
        }
      } else if (e.ctrlKey && e.code === 'ArrowLeft') {
        e.preventDefault();
        seekTo(currentTime - 2);
      } else if (e.ctrlKey && e.code === 'ArrowRight') {
        e.preventDefault();
        seekTo(currentTime + 2);
      } else if (e.ctrlKey && e.shiftKey && e.code === 'KeyS') {
        e.preventDefault();
        splitSegment();
      } else if (e.ctrlKey && e.shiftKey && e.code === 'KeyD') {
        e.preventDefault();
        deleteSegment(activeSegmentId);
      } else if (e.ctrlKey && e.code === 'KeyZ') {
        e.preventDefault();
        handleUndo();
      } else if (e.ctrlKey && e.code === 'KeyY') {
        e.preventDefault();
        handleRedo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeSegmentId, segments, currentTime, isPlaying, duration, historyIndex]);

  // --- DRAW WAVEFORM CANVAS ---
  useEffect(() => {
    const canvas = waveformCanvasRef.current;
    if (!canvas || audioPeaks.length === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Handle canvas sizing and high DPI
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;
    const virtualWidth = width * zoomLevel;

    // Clear background (beautiful slate workspace grid)
    ctx.fillStyle = '#0f172a'; // slate-900
    ctx.fillRect(0, 0, width, height);

    // Draw grid lines dynamically spaced depending on zoom
    const pixelsPerSecond = virtualWidth / duration;
    const targetSpacingPx = 80;
    const secondsPerSpacing = targetSpacingPx / pixelsPerSecond;
    const niceIntervals = [0.1, 0.5, 1.0, 2.0, 5.0, 10.0, 30.0, 60.0, 300.0, 600.0, 1800.0, 3600.0];
    const gridInterval = niceIntervals.find(interval => interval >= secondsPerSpacing) || niceIntervals[niceIntervals.length - 1];

    ctx.strokeStyle = 'rgba(51, 65, 85, 0.4)'; // slate-700
    ctx.lineWidth = 1;

    // Find visible time range
    const firstVisibleTime = (scrollLeft / virtualWidth) * duration;
    const lastVisibleTime = ((scrollLeft + width) / virtualWidth) * duration;

    const startGridMultiplier = Math.floor(firstVisibleTime / gridInterval);
    const endGridMultiplier = Math.ceil(lastVisibleTime / gridInterval);

    for (let m = startGridMultiplier; m <= endGridMultiplier; m++) {
      const timeMark = m * gridInterval;
      if (timeMark < 0 || timeMark > duration) continue;

      const x = (timeMark / duration) * virtualWidth - scrollLeft;
      if (x < 0 || x > width) continue;

      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();

      // Format time string nicely (hh:mm:ss.ms or mm:ss.ms)
      let timeStr = `${timeMark.toFixed(1)}s`;
      if (timeMark >= 60) {
        const mins = Math.floor(timeMark / 60);
        const secs = timeMark % 60;
        timeStr = `${mins}:${secs.toFixed(1).padStart(4, '0')}`;
      }

      ctx.fillStyle = '#64748b'; // slate-500
      ctx.font = '10px monospace';
      ctx.fillText(timeStr, x + 4, 15);
    }

    // Draw a professional centerline (silence timeline baseline)
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.2)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();
    ctx.setLineDash([]); // Reset dash

    // Draw the actual visual peaks (Audio Waves) inside visible range
    const barWidth = virtualWidth / audioPeaks.length;
    const firstVisiblePeakIndex = Math.max(0, Math.floor(scrollLeft / barWidth));
    const lastVisiblePeakIndex = Math.min(audioPeaks.length - 1, Math.ceil((scrollLeft + width) / barWidth));

    for (let i = firstVisiblePeakIndex; i <= lastVisiblePeakIndex; i++) {
      const peak = audioPeaks[i];
      const x = i * barWidth - scrollLeft;
      const peakHeight = Math.max(2, peak * (height - 40));
      const y = (height - peakHeight) / 2;
      
      const currentTimelineTime = (i / audioPeaks.length) * duration;
      const associatedSeg = segments.find(s => currentTimelineTime >= s.start_time && currentTimelineTime <= s.end_time);
      const isPast = currentTimelineTime < currentTime;

      let fillStyle = 'rgba(71, 85, 105, 0.4)'; // Default silent color
      if (associatedSeg) {
        const speaker = speakers.find(spk => spk.id === associatedSeg.speaker_id);
        const baseColor = speaker ? speaker.color : '#10b981';
        if (isPast) {
          fillStyle = baseColor; // Bright active played portion
        } else {
          fillStyle = `${baseColor}44`; // Dimmer 25% opacity for future
        }
      } else {
        if (isPast) {
          fillStyle = 'rgba(148, 163, 184, 0.75)'; // Bright slate played silent portion
        } else {
          fillStyle = 'rgba(71, 85, 105, 0.2)'; // Dim future silent portion
        }
      }

      ctx.fillStyle = fillStyle;
      const radius = Math.max(1, Math.min(3, barWidth / 2));
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x, y, Math.max(1.5, barWidth - 0.5), peakHeight, radius);
      } else {
        ctx.rect(x, y, Math.max(1.5, barWidth - 0.5), peakHeight);
      }
      ctx.fill();
    }

    // Draw Segments bounding boxes & labels like DAW audio regions
    segments.forEach(seg => {
      const startX = (seg.start_time / duration) * virtualWidth - scrollLeft;
      const endX = (seg.end_time / duration) * virtualWidth - scrollLeft;
      const segWidth = endX - startX;

      if (endX < 0 || startX > width) return; // completely hidden

      const speaker = speakers.find(spk => spk.id === seg.speaker_id);
      const color = speaker ? speaker.color : '#10b981';
      const isActive = seg.id === activeSegmentId;

      // 1. Clip region background color backdrop with beautiful glow/translucency
      ctx.fillStyle = isActive ? `${color}1a` : `${color}06`; // 10% or 2.5% opacity background
      ctx.fillRect(startX, 0, segWidth, height);

      // 2. Beautiful vertical clip boundaries
      ctx.strokeStyle = color;
      ctx.lineWidth = isActive ? 2.5 : 1.2;
      ctx.beginPath();
      ctx.moveTo(startX, 0);
      ctx.lineTo(startX, height);
      ctx.moveTo(endX, 0);
      ctx.lineTo(endX, height);
      ctx.stroke();

      // Top and bottom track bounds
      ctx.strokeStyle = `${color}40`; // low opacity border bounds
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(startX, 1);
      ctx.lineTo(endX, 1);
      ctx.moveTo(startX, height - 1);
      ctx.lineTo(endX, height - 1);
      ctx.stroke();

      // 3. Top Label Badge
      const labelText = speaker ? speaker.display_name.split(' ')[0] : 'Спикер';
      ctx.font = 'bold 9px sans-serif';
      const labelWidth = ctx.measureText(labelText).width + 12;
      const badgeWidth = Math.min(segWidth - 4, labelWidth);

      if (badgeWidth > 15) {
        ctx.fillStyle = color;
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(startX + 2, 4, badgeWidth, 18, 3);
        } else {
          ctx.rect(startX + 2, 4, badgeWidth, 18);
        }
        ctx.fill();

        ctx.fillStyle = '#0f172a'; // Deep slate text for accessibility
        ctx.fillText(labelText, startX + 8, 16);
      }

      // 4. Elegant DAW grabs on borders
      ctx.fillStyle = color;
      ctx.fillRect(startX - 1.5, height / 2 - 12, 3, 24);
      ctx.fillRect(endX - 1.5, height / 2 - 12, 3, 24);

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;

      ctx.beginPath();
      ctx.arc(startX, height / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(endX, height / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Draw glowing red playhead laser cursor
    const cursorX = (currentTime / duration) * virtualWidth - scrollLeft;
    if (cursorX >= 0 && cursorX <= width) {
      ctx.shadowColor = 'rgba(239, 68, 68, 0.4)';
      ctx.shadowBlur = 4;

      ctx.strokeStyle = '#ef4444'; // red-500
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cursorX, 0);
      ctx.lineTo(cursorX, height);
      ctx.stroke();

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;

      // Triangular Playhead handle at the top
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(cursorX - 5, 0);
      ctx.lineTo(cursorX + 5, 0);
      ctx.lineTo(cursorX, 8);
      ctx.closePath();
      ctx.fill();
    }

  }, [audioPeaks, duration, currentTime, segments, activeSegmentId, speakers, zoomLevel, scrollLeft]);

  // Auto-scroll scrollable container during active playback to keep cursor centered
  useEffect(() => {
    if (!isPlaying) return;
    const container = scrollContainerRef.current;
    if (!container) return;

    const viewportWidth = container.clientWidth;
    const virtualWidth = viewportWidth * zoomLevel;
    const cursorX = (currentTime / duration) * virtualWidth;

    const currentScroll = container.scrollLeft;
    const minVisible = currentScroll + viewportWidth * 0.15;
    const maxVisible = currentScroll + viewportWidth * 0.85;

    if (cursorX < minVisible || cursorX > maxVisible) {
      container.scrollLeft = cursorX - viewportWidth / 2;
    }
  }, [currentTime, duration, zoomLevel, isPlaying]);

  // Handle click/drag on Canvas Waveform to change playhead or drag segment boundaries
  const handleWaveformInteraction = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = waveformCanvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const virtualWidth = rect.width * zoomLevel;
    const clickTime = ((clickX + scrollLeft) / virtualWidth) * duration;

    // Check if clicked close to any segment boundary (within 10px in virtual coordinates)
    const thresholdSec = (10 / virtualWidth) * duration;
    let draggedBoundary: { segId: string; type: 'start' | 'end' } | null = null;

    for (const seg of segments) {
      if (Math.abs(clickTime - seg.start_time) < thresholdSec) {
        draggedBoundary = { segId: seg.id, type: 'start' };
        break;
      }
      if (Math.abs(clickTime - seg.end_time) < thresholdSec) {
        draggedBoundary = { segId: seg.id, type: 'end' };
        break;
      }
    }

    if (draggedBoundary) {
      // Handle drag
      const handleMouseMove = (moveEvent: MouseEvent) => {
        const moveRect = canvas.getBoundingClientRect();
        const moveX = moveEvent.clientX - moveRect.left;
        const currentScrollLeft = scrollContainerRef.current?.scrollLeft || 0;
        const moveTime = parseFloat((((moveX + currentScrollLeft) / (moveRect.width * zoomLevel)) * duration).toFixed(2));
        const targetSeg = segments.find(s => s.id === draggedBoundary!.segId);
        
        if (targetSeg) {
          if (draggedBoundary!.type === 'start') {
            const nextStart = Math.max(0, Math.min(targetSeg.end_time - 0.1, moveTime));
            updateActiveTimes(nextStart, targetSeg.end_time);
          } else {
            const nextEnd = Math.max(targetSeg.start_time + 0.1, Math.min(duration, moveTime));
            updateActiveTimes(targetSeg.start_time, nextEnd);
          }
        }
      };

      const handleMouseUp = () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
        addAuditLog('Изменение границ', `Перетащены временные границы сегмента #${draggedBoundary!.segId}`);
      };

      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    } else {
      // Just seek playhead
      seekTo(clickTime);

      // Select segment under cursor
      const clickedSeg = segments.find(s => clickTime >= s.start_time && clickTime <= s.end_time);
      if (clickedSeg) {
        setActiveSegmentId(clickedSeg.id);
      }
    }
  };

  // Change cursor on canvas hover over borders
  const handleWaveformMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = waveformCanvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const hoverX = e.clientX - rect.left;
    const virtualWidth = rect.width * zoomLevel;
    const hoverTime = ((hoverX + scrollLeft) / virtualWidth) * duration;
    const thresholdSec = (8 / virtualWidth) * duration;

    const isNearBorder = segments.some(seg => 
      Math.abs(hoverTime - seg.start_time) < thresholdSec || 
      Math.abs(hoverTime - seg.end_time) < thresholdSec
    );

    canvas.style.cursor = isNearBorder ? 'ew-resize' : 'pointer';
  };

  // --- ACTIONS: EXPORT & IMPORT ---
  const handleExportJSON = () => {
    // Export standard Gecko format
    const exportData = {
      project_name: "gecko-next-markup",
      exported_at: new Date().toISOString(),
      duration: duration,
      speakers: speakers.map(s => ({ id: s.id, name: s.display_name })),
      glossary: glossary.map(g => ({ word: g.value, normalized: g.normalized_value, type: g.type })),
      segments: segments.map(s => ({
        id: s.id,
        start: s.start_time,
        end: s.end_time,
        text: s.text,
        speaker_id: s.speaker_id,
        confidence: s.confidence,
        comments: s.comments
      })),
      audit_log: auditLogs
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gecko_next_markup_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    addAuditLog('Экспорт JSON', 'Проект успешно экспортирован в формате Gecko JSON');
    
    setTaskStatus('Выгружена');
    setAiNotification('Файл разметки успешно экспортирован!');
    setTimeout(() => setAiNotification(null), 4000);
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        let importedSegments: Segment[] = [];
        let importedSpeakers: Speaker[] = [];

        if (data.segments && Array.isArray(data.segments)) {
          // Parse segments (standard Gecko format)
          importedSegments = data.segments.map((s: any, idx: number) => ({
            id: s.id || `imported_${idx}`,
            start_time: s.start || s.start_time || 0,
            end_time: s.end || s.end_time || 1,
            text: s.text || '',
            speaker_id: s.speaker_id || 'spk_1',
            status: 'unchecked',
            confidence: s.confidence || 1.0,
            comments: s.comments || []
          }));

          if (data.speakers && Array.isArray(data.speakers)) {
            importedSpeakers = data.speakers.map((s: any, i: number) => ({
              id: s.id || `spk_${i}`,
              display_name: s.name || s.display_name || `Спикер ${i + 1}`,
              color: DEFAULT_SPEAKERS[i % DEFAULT_SPEAKERS.length].color
            }));
          }
        } else if (data.monologues && Array.isArray(data.monologues)) {
          // Parse monologues format
          const speakerMap: Record<string, Speaker> = {};
          let spkIdx = 0;

          importedSegments = data.monologues.map((m: any, idx: number) => {
            let text = "";
            if (m.terms && Array.isArray(m.terms)) {
              m.terms.forEach((term: any, tIdx: number) => {
                const termText = term.text || "";
                if (tIdx === 0) {
                  text += termText;
                } else {
                  const isPunct = term.type === 'PUNCTUATION' || termText === ',' || termText === '.' || termText === '?' || termText === '!' || termText === ':' || termText === ';';
                  if (isPunct) {
                    text += termText;
                  } else {
                    text += " " + termText;
                  }
                }
              });
            } else {
              text = m.text || m.text === "" ? m.text : "";
            }

            // Clean clean double spaces or weird symbols
            text = text.replace(/\s+/g, ' ').trim();

            let speakerId = 'spk_1';
            if (m.speaker) {
              const mSpkId = m.speaker.id || 'speaker_unknown';
              const mSpkName = m.speaker.name || mSpkId;

              if (!speakerMap[mSpkId]) {
                const colors = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ec4899', '#14b8a6', '#f43f5e'];
                speakerMap[mSpkId] = {
                  id: mSpkId,
                  display_name: mSpkName,
                  color: colors[spkIdx % colors.length]
                };
                spkIdx++;
              }
              speakerId = mSpkId;
            }

            return {
              id: `monologue_${idx}`,
              start_time: m.start !== undefined ? m.start : 0,
              end_time: m.end !== undefined ? m.end : 1,
              text: text,
              speaker_id: speakerId,
              status: 'unchecked',
              confidence: m.confidence || 1.0,
              comments: []
            };
          });

          importedSpeakers = Object.values(speakerMap);
        }

        if (importedSegments.length > 0) {
          setSegments(importedSegments);
          localStorage.setItem('gecko_segments', JSON.stringify(importedSegments));
          
          if (importedSpeakers.length > 0) {
            setSpeakers(importedSpeakers);
          }

          addAuditLog('Импорт JSON', `Успешно импортирован файл разметки. Загружено ${importedSegments.length} сегментов.`);
          setAiNotification(`Успешно импортировано сегментов: ${importedSegments.length}`);
          setTimeout(() => setAiNotification(null), 4000);
          
          setActiveSegmentId(importedSegments[0].id);
          seekTo(importedSegments[0].start_time);
          
          // Dynamically adjust duration to fit the last segment if needed
          const lastEnd = Math.max(...importedSegments.map(s => s.end_time));
          if (lastEnd > duration) {
            setDuration(Math.ceil(lastEnd + 5));
          }
        } else {
          alert('Файл некорректен. Отсутствует поддерживаемый формат разметки (segments или monologues).');
        }
      } catch (err) {
        alert('Ошибка при чтении JSON файла.');
      }
    };
    reader.readAsText(file);
  };

  // --- MP4 VIDEO MEDIA UPLOAD HANDLER ---
  const handleMediaUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setMediaFile(file);
    const url = URL.createObjectURL(file);
    setMediaUrl(url);
    setIsAudioOnly(file.type.startsWith('audio/'));

    // Reset play state
    setIsPlaying(false);
    setCurrentTime(0);

    addAuditLog('Загрузка медиа', `Загружен новый медиафайл: ${file.name} (${file.type})`);
  };

  // --- GEMINI AI ASSISTANT TRIGGERS ---
  const triggerAiCorrection = async () => {
    if (!activeSegment) return;
    setAiLoading(true);
    setAiReport(null);

    try {
      const response = await fetch('/api/gemini/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: activeSegment.text,
          taskType: 'grammar',
          glossary: glossary.map(g => g.value)
        })
      });

      const data = await response.json();
      
      if (data.success) {
        updateActiveText(data.text);
        addAuditLog('AI Коррекция', `Исправлена орфография сегмента #${activeSegmentId}`);
        setAiNotification('Текст успешно исправлен ИИ!');
      } else {
        // Fallback mock check was triggered
        if (data.mockResponse) {
          updateActiveText(data.mockResponse);
          addAuditLog('ИИ симуляция', `Применено локальное автоисправление к сегменту #${activeSegmentId}`);
          setAiNotification('ИИ: Применено локальное правило автоисправления');
        } else {
          setAiNotification('ИИ временно недоступен.');
        }
      }
      setTimeout(() => setAiNotification(null), 3000);
    } catch (e) {
      console.error(e);
      setAiNotification('Ошибка соединения с сервером ИИ.');
      setTimeout(() => setAiNotification(null), 3000);
    } finally {
      setAiLoading(false);
    }
  };

  const triggerAiRuleCheck = async () => {
    if (!activeSegment) return;
    setAiLoading(true);
    setAiReport(null);

    try {
      const response = await fetch('/api/gemini/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: activeSegment.text,
          taskType: 'check_rules',
          glossary: glossary.map(g => g.value)
        })
      });

      const data = await response.json();
      
      if (data.success) {
        setAiReport(data.text);
        addAuditLog('AI Валидация', `Проведен анализ текста сегмента #${activeSegmentId} на правила разметки`);
      } else {
        if (data.mockResponse) {
          setAiReport(data.mockResponse);
        } else {
          setAiReport('Не удалось связаться с ИИ-помощником. Настройте GEMINI_API_KEY.');
        }
      }
    } catch (e) {
      setAiReport('Ошибка при получении ответа от ИИ-помощника.');
    } finally {
      setAiLoading(false);
    }
  };

  // --- GLOSSARY DICTIONARY MODULE ACTIONS ---
  const handleAddTerm = () => {
    if (!newTermValue.trim()) return;
    
    const normalized = newTermValue.trim().toLowerCase();
    const isDuplicate = glossary.some(g => g.value.toLowerCase() === normalized);
    
    if (isDuplicate) {
      alert('Данный термин уже внесен в глоссарий.');
      return;
    }

    const term: GlossaryTerm = {
      id: 't_' + Date.now(),
      value: newTermValue.trim(),
      normalized_value: normalized,
      type: newTermType,
      status: 'new',
      comment: newTermComment
    };

    setGlossary(prev => [...prev, term]);
    addAuditLog('Добавлен термин', `В глоссарий добавлен термин: "${term.value}" (${term.type})`);
    
    // Clear form
    setNewTermValue('');
    setNewTermComment('');
    setAiNotification(`Термин "${term.value}" добавлен.`);
    setTimeout(() => setAiNotification(null), 3000);
  };

  const handleUpdateTermStatus = (id: string, status: 'approved' | 'rejected') => {
    setGlossary(prev => prev.map(g => g.id === id ? { ...g, status } : g));
    const term = glossary.find(g => g.id === id);
    addAuditLog('Статус термина', `Для термина "${term?.value}" установлен статус: ${status === 'approved' ? 'Одобрен' : 'Отклонен'}`);
  };

  // --- FILTERED SEGMENTS LIST ---
  const filteredSegments = useMemo(() => {
    if (!searchQuery.trim()) return segments;
    const query = searchQuery.toLowerCase();
    return segments.filter(s => 
      s.text.toLowerCase().includes(query) || 
      s.id.toLowerCase().includes(query) ||
      (speakers.find(sp => sp.id === s.speaker_id)?.display_name.toLowerCase().includes(query))
    );
  }, [segments, searchQuery, speakers]);

  if (!currentUser) {
    return <Auth onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div id="gecko_root" className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none antialiased">
      
      {/* --- HEADER BAR --- */}
      <header id="header_panel" className="bg-slate-900 border-b border-slate-800 px-6 py-4 flex flex-wrap justify-between items-center gap-4 shadow-md shrink-0">
        <div className="flex items-center gap-3">
          <Activity className="h-6 w-6 text-emerald-500 animate-pulse" />
          <span className="text-xl font-black tracking-wider text-emerald-400">gecko-next</span>
          <span className="text-xs bg-slate-800 text-slate-400 px-2.5 py-1 rounded-full font-mono border border-slate-700">v1.1 MVP</span>
        </div>

        {/* Global Notifications and Quick info */}
        {aiNotification && (
          <div className="animate-bounce bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 text-xs px-3 py-1.5 rounded-lg flex items-center gap-2 font-medium">
            <Sparkles className="h-4.5 w-4.5 text-emerald-400" />
            {aiNotification}
          </div>
        )}

        <div className="flex items-center gap-3">
          {/* Load/Export shortcuts */}
          <label className="cursor-pointer bg-slate-800 hover:bg-slate-700 text-xs px-3 py-2 rounded-lg font-medium border border-slate-700 flex items-center gap-2 transition-all">
            <Upload className="h-4 w-4 text-emerald-400" />
            Загрузить JSON
            <input type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
          </label>
          
          <button
            onClick={handleExportJSON}
            className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs px-4 py-2 rounded-lg font-bold flex items-center gap-2 shadow-lg hover:shadow-emerald-900/20 transition-all cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Экспорт JSON
          </button>

          {/* Role selection switcher */}
          <div className="bg-slate-950 p-1 rounded-xl border border-slate-800 flex items-center">
            {currentUser.role === 'admin' ? (
              <>
                <button
                  onClick={() => { setRole('annotator'); addAuditLog('Смена роли', 'Администратор переключился на интерфейс РАЗМЕТЧИКА'); }}
                  className={`text-xs px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    role === 'annotator' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Разметчик
                </button>
                <button
                  onClick={() => { setRole('verifier'); addAuditLog('Смена роли', 'Администратор переключился на интерфейс ВЕРИФИКАТОРА'); }}
                  className={`text-xs px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    role === 'verifier' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Верификатор
                </button>
                <button
                  onClick={() => { setRole('admin'); addAuditLog('Смена роли', 'Администратор переключился на интерфейс АНАЛИТИКИ'); }}
                  className={`text-xs px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    role === 'admin' ? 'bg-purple-500/10 text-purple-400 border border-purple-500/30' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Аналитика
                </button>
              </>
            ) : (
              <div className="text-xs px-4 py-1.5 rounded-lg font-bold bg-slate-900 border border-slate-800 text-emerald-400 flex items-center gap-1.5 select-none" title="Ваша назначенная роль заблокирована администратором">
                <span>Профиль:</span>
                <span className="text-slate-200">
                  {currentUser.role === 'verifier' ? 'Верификатор' : 'Разметчик'}
                </span>
              </div>
            )}
          </div>

          {/* User Profile Info & Logout badge */}
          <div className="flex items-center gap-3 bg-slate-950/60 pl-3.5 pr-2 py-1.5 rounded-xl border border-slate-800">
            <div className="flex flex-col text-right">
              <span className="text-[11px] font-bold text-white leading-tight">{currentUser.display_name}</span>
              <span className="text-[9px] text-slate-500 uppercase tracking-wider font-mono font-semibold">
                @{currentUser.username}
              </span>
            </div>
            <button
              onClick={handleLogout}
              className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-rose-400 transition-all cursor-pointer"
              title="Выйти из аккаунта"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* --- TASK & METRICS TRACKING BAR --- */}
      <section className="bg-slate-900/60 px-6 py-3 border-b border-slate-800 flex flex-wrap justify-between items-center gap-3 shrink-0">
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-2 text-slate-400">
            <FileText className="h-4 w-4 text-slate-500" />
            <span>Файл:</span>
            <span className="text-slate-200 font-medium max-w-[200px] truncate">
              {mediaFile ? mediaFile.name : 'Используется встроенная демо-запись (30.0с)'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-400">Статус задачи:</span>
            <span className={`px-2 py-0.5 rounded-md font-bold ${
              taskStatus === 'В работе' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
              taskStatus === 'На проверке' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' :
              taskStatus === 'Accepted' || taskStatus === 'Принята' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
              taskStatus === 'Выгружена' ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30' :
              'bg-red-500/20 text-red-400 border border-red-500/30'
            }`}>
              {taskStatus}
            </span>
          </div>
        </div>

        {/* Quick project progress */}
        <div className="flex items-center gap-6 text-xs text-slate-400">
          <div className="flex items-center gap-1.5">
            <span>Прогресс:</span>
            <span className="font-bold text-slate-200">{projectStats.checkedCount} / {projectStats.totalCount} сегм.</span>
            <div className="w-16 bg-slate-800 h-1.5 rounded-full overflow-hidden">
              <div className="bg-emerald-500 h-full" style={{ width: `${projectStats.completionPercent}%` }}></div>
            </div>
          </div>
          
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            <span>Ошибки/Пустые:</span>
            <span className="font-bold text-amber-400">{projectStats.emptyCount + projectStats.overlapCount}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span>Итоговое Качество (QC):</span>
            <span className={`font-black ${projectStats.qualityScore > 80 ? 'text-emerald-400' : 'text-amber-400'}`}>
              {projectStats.qualityScore}%
            </span>
          </div>
        </div>
      </section>

      {/* --- MAIN SPLIT CONTAINER --- */}
      <main className="flex-1 flex overflow-hidden min-h-0">
        
        {/* --- LEFT HAND: WORKSPACE (65% width) --- */}
        <div className="w-[65%] flex flex-col min-h-0 border-r border-slate-800 bg-slate-900/20 p-5 gap-4 overflow-y-auto">
          
          {/* 1. MEDIA PLAYER AND UPLOADER PANEL */}
          <div id="media_panel" className="bg-slate-900 rounded-xl p-4 border border-slate-800 flex flex-col gap-3 shadow-lg">
            <div className="flex justify-between items-center pb-2 border-b border-slate-800">
              <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Медиа-панель</span>
              
              {/* Select local video/audio button */}
              <div className="flex items-center gap-2">
                <label className="cursor-pointer bg-slate-800 hover:bg-slate-700 text-[10px] px-2.5 py-1.5 rounded border border-slate-700 flex items-center gap-1.5 transition-all">
                  <Upload className="h-3 w-3 text-emerald-400" />
                  Загрузить MP4 / Аудио
                  <input type="file" accept="video/*,audio/*" onChange={handleMediaUpload} className="hidden" />
                </label>
                {mediaFile && (
                  <button
                    onClick={() => { setMediaFile(null); setMediaUrl(null); setIsAudioOnly(true); addAuditLog('Очистка медиа', 'Сброшен медиафайл к демо-записи'); }}
                    className="text-[10px] hover:text-red-400 cursor-pointer text-slate-400"
                  >
                    Сбросить
                  </button>
                )}
              </div>
            </div>

            {/* Video container if uploaded. If audio or mock, show attractive visual background */}
            <div className="bg-slate-950 rounded-lg aspect-video max-h-[220px] overflow-hidden flex items-center justify-center border border-slate-800 relative">
              {mediaUrl ? (
                isAudioOnly ? (
                  // Audio visual wave background
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4">
                    <Volume2 className="h-10 w-10 text-emerald-500 animate-pulse mb-2" />
                    <span className="text-sm font-bold text-slate-200">Воспроизведение аудиофайла</span>
                    <span className="text-xs text-slate-500 mt-1">{mediaFile?.name}</span>
                    <audio
                      ref={audioRef}
                      src={mediaUrl}
                      onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
                      onDurationChange={() => setDuration(audioRef.current?.duration || 30.0)}
                      className="hidden"
                    />
                  </div>
                ) : (
                  // Full video player
                  <video
                    ref={videoRef}
                    src={mediaUrl}
                    onTimeUpdate={() => setCurrentTime(videoRef.current?.currentTime || 0)}
                    onDurationChange={() => setDuration(videoRef.current?.duration || 30.0)}
                    className="w-full h-full object-contain"
                  />
                )
              ) : (
                // Beautiful Mock Mode Audio Graphic
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4">
                  <Sliders className="h-10 w-10 text-emerald-400 animate-bounce mb-2" />
                  <span className="text-sm font-bold text-emerald-300">Режим демонстрации без файла</span>
                  <span className="text-[11px] text-slate-500 max-w-[320px] mt-1">
                    Сгенерирована интерактивная звуковая дорожка. Вы можете изменять границы и текст.
                  </span>
                  
                  {/* Synthesis generator option */}
                  <div className="mt-3 flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="synthCheck"
                      checked={synthSound}
                      onChange={(e) => setSynthSound(e.target.checked)}
                      className="accent-emerald-500 rounded h-3.5 w-3.5"
                    />
                    <label htmlFor="synthCheck" className="text-[10px] text-slate-400 cursor-pointer">
                      Генерировать звук речи при проигрывании сегментов
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Micro Player Controls */}
            <div className="flex flex-wrap justify-between items-center pt-2 gap-3 bg-slate-950 p-3 rounded-lg border border-slate-800">
              <div className="flex items-center gap-2">
                <button
                  onClick={togglePlay}
                  className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 h-8 w-8 rounded-full flex items-center justify-center font-bold transition-all transform active:scale-95 shadow cursor-pointer"
                >
                  {isPlaying ? <Pause className="h-4.5 w-4.5 fill-slate-950" /> : <Play className="h-4.5 w-4.5 fill-slate-950 ml-0.5" />}
                </button>

                <button
                  onClick={() => seekTo(0)}
                  title="Сбросить в начало"
                  className="p-1.5 text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>

              {/* Time displays */}
              <div className="text-xs font-mono text-slate-300 flex items-center gap-1">
                <span className="text-emerald-400 font-bold">{currentTime.toFixed(2)}s</span>
                <span className="text-slate-600">/</span>
                <span>{duration.toFixed(2)}s</span>
              </div>

              {/* Volume Slider Control */}
              <div className="flex items-center gap-2 bg-slate-900/80 px-2 py-1 rounded-md border border-slate-800">
                <button
                  onClick={() => setVolume(prev => prev === 0 ? 1.0 : 0)}
                  className="text-slate-400 hover:text-slate-200 p-0.5 rounded transition-colors cursor-pointer"
                  title={volume === 0 ? "Включить звук" : "Выключить звук"}
                >
                  {volume === 0 ? (
                    <VolumeX className="h-4 w-4 text-rose-400" />
                  ) : volume < 0.5 ? (
                    <Volume1 className="h-4 w-4 text-slate-300" />
                  ) : (
                    <Volume2 className="h-4 w-4 text-emerald-400" />
                  )}
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={volume}
                  onChange={(e) => setVolume(parseFloat(e.target.value))}
                  className="w-16 md:w-24 h-1 accent-emerald-500 bg-slate-700 rounded-lg cursor-pointer"
                  title={`Громкость: ${Math.round(volume * 100)}%`}
                />
                <span className="text-[10px] text-slate-400 font-mono w-8 text-right">
                  {Math.round(volume * 100)}%
                </span>
              </div>

              {/* Speed rate selection */}
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-slate-500 font-bold mr-1">СКОРОСТЬ:</span>
                {[0.5, 0.75, 1.0, 1.25, 1.5].map(rate => (
                  <button
                    key={rate}
                    onClick={() => setPlaybackRate(rate)}
                    className={`text-[10px] px-2 py-1 rounded transition-all font-mono font-bold cursor-pointer ${
                      playbackRate === rate ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 2. WAVEFORM TIMELINE */}
          <div className="bg-slate-900 rounded-xl p-4 border border-slate-800 flex flex-col gap-3 shadow-lg">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-emerald-400" />
                <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Интерактивная аудиоволна</span>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 bg-slate-800/60 py-1 px-3 rounded-lg border border-slate-700">
                  <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Масштаб</span>
                  <button
                    onClick={() => setZoomLevel(prev => Math.max(1, Math.round(prev / 1.5)))}
                    className="text-xs bg-slate-800 hover:bg-slate-700 px-1.5 py-0.5 rounded text-slate-300 font-bold border border-slate-600 cursor-pointer"
                    title="Уменьшить"
                  >
                    -
                  </button>
                  <input
                    type="range"
                    min="1"
                    max="300"
                    step="1"
                    value={zoomLevel}
                    onChange={(e) => setZoomLevel(parseFloat(e.target.value))}
                    className="w-24 md:w-40 h-1 accent-emerald-500 bg-slate-700 rounded-lg cursor-pointer"
                  />
                  <button
                    onClick={() => setZoomLevel(prev => Math.min(300, Math.round(prev * 1.5)))}
                    className="text-xs bg-slate-800 hover:bg-slate-700 px-1.5 py-0.5 rounded text-slate-300 font-bold border border-slate-600 cursor-pointer"
                    title="Увеличить"
                  >
                    +
                  </button>
                  <span className="text-xs text-emerald-400 font-mono font-bold min-w-[35px] text-right">
                    {zoomLevel.toFixed(0)}x
                  </span>
                </div>
              </div>
            </div>

            {/* Actual Interactive Waveform Canvas inside scroll container */}
            <div 
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className="relative border border-slate-800 rounded-lg overflow-x-auto h-[135px] bg-slate-950 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent"
            >
              {/* Dummy spacer to create the native horizontal scrollbar based on zoomLevel */}
              <div style={{ width: `${100 * zoomLevel}%`, minWidth: '100%', height: '1px' }} />
              
              {/* The sticky canvas which stays within the visible viewport window of the scroll box */}
              <canvas
                ref={waveformCanvasRef}
                onMouseDown={handleWaveformInteraction}
                onMouseMove={handleWaveformMouseMove}
                className="sticky left-0 top-0 h-full w-full block cursor-pointer"
              />
              {isDecodingAudio && (
                <div className="absolute inset-0 bg-slate-950/80 flex items-center justify-center gap-2 pointer-events-none z-10">
                  <div className="h-4 w-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                  <span className="text-xs text-emerald-400 font-mono">Анализ аудиодорожки...</span>
                </div>
              )}
            </div>

            <div className="flex justify-between items-center text-[10px] text-slate-500 font-mono leading-none">
              <span>* Кликните по волне для перемещения воспроизведения</span>
              <span>* Перетаскивайте крайние точки сегментов для изменения длительности</span>
            </div>
          </div>

          {/* 3. ACTIVE SEGMENT TEXT & TIME EDITOR */}
          {activeSegment ? (
            <div className="bg-slate-900 rounded-xl p-4 border border-slate-800 flex flex-col gap-4 shadow-lg">
              <div className="flex justify-between items-start">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] text-emerald-400 font-bold tracking-wider uppercase">Активный Сегмент</span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-200">Интервал: {activeSegment.start_time.toFixed(2)}с – {activeSegment.end_time.toFixed(2)}с</span>
                    <span className="text-xs text-slate-500">({(activeSegment.end_time - activeSegment.start_time).toFixed(2)}с)</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Status checkbox mark */}
                  <button
                    onClick={() => {
                      const updated = segments.map(s => s.id === activeSegment.id ? { ...s, status: s.status === 'checked' ? 'unchecked' : 'checked' as any } : s);
                      saveState(updated, 'Статус сегмента', `Изменен статус проверки для сегмента #${activeSegment.id}`);
                    }}
                    className={`text-xs px-2.5 py-1 rounded border flex items-center gap-1.5 font-bold transition-all cursor-pointer ${
                      activeSegment.status === 'checked'
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                        : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    {activeSegment.status === 'checked' ? <CheckSquare className="h-4 w-4 text-emerald-400" /> : <Square className="h-4 w-4" />}
                    Проверен
                  </button>

                  <button
                    onClick={() => deleteSegment(activeSegment.id)}
                    className="p-1.5 bg-red-950/40 text-red-400 border border-red-900/50 hover:bg-red-900/40 rounded transition-all cursor-pointer"
                    title="Удалить речевой сегмент"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Segment timeline operations (split, merge, play) */}
              <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-slate-800/80">
                <button
                  onClick={playActiveSegmentOnly}
                  className="bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 px-3 py-1.5 rounded font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 text-emerald-400 fill-emerald-400/20" />
                  Проиграть сегмент
                </button>

                <button
                  onClick={playActiveWithPadding}
                  className="bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 px-3 py-1.5 rounded font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Clock className="h-3.5 w-3.5 text-blue-400" />
                  Слушать с отступом (-0.5с)
                </button>

                <div className="h-5 w-[1px] bg-slate-800 mx-1"></div>

                <button
                  onClick={splitSegment}
                  className="bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 px-3 py-1.5 rounded font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                  title="Разрезать сегмент пополам"
                >
                  <Scissors className="h-3.5 w-3.5 text-amber-400" />
                  Разделить
                </button>

                <button
                  onClick={mergeWithNext}
                  className="bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 px-3 py-1.5 rounded font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                  title="Объединить со следующим по времени сегментом"
                >
                  <GitMerge className="h-3.5 w-3.5 text-indigo-400" />
                  Объединить со след.
                </button>
              </div>

              {/* Speaker Select */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Голос / Говорящий спикер</label>
                  <select
                    value={activeSegment.speaker_id}
                    onChange={(e) => updateActiveSpeaker(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                  >
                    {speakers.map(sp => (
                      <option key={sp.id} value={sp.id}>{sp.display_name}</option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Точная корректировка времени (сек)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="0.01"
                      value={activeSegment.start_time}
                      onChange={(e) => updateActiveTimes(parseFloat(e.target.value) || 0, activeSegment.end_time)}
                      className="bg-slate-950 border border-slate-800 rounded px-2 py-1.5 text-xs text-slate-200 focus:outline-none w-full font-mono text-center"
                    />
                    <span className="text-slate-600 font-mono">—</span>
                    <input
                      type="number"
                      step="0.01"
                      value={activeSegment.end_time}
                      onChange={(e) => updateActiveTimes(activeSegment.start_time, parseFloat(e.target.value) || 0)}
                      className="bg-slate-950 border border-slate-800 rounded px-2 py-1.5 text-xs text-slate-200 focus:outline-none w-full font-mono text-center"
                    />
                  </div>
                </div>
              </div>

              {/* Main text box for annotation text */}
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Транскрипция речи (Текст)</label>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-slate-500 font-mono">ASR Confidence: {((activeSegment.confidence || 0.9) * 100).toFixed(0)}%</span>
                  </div>
                </div>
                
                <textarea
                  value={activeSegment.text}
                  onChange={(e) => updateActiveText(e.target.value)}
                  placeholder="Введите транскрибированный текст услышанной речи..."
                  className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-sm text-slate-100 focus:outline-none focus:border-emerald-500 min-h-[80px] leading-relaxed resize-y"
                />
              </div>

              {/* Dynamic validation warnings check list */}
              {activeSegmentErrors.length > 0 && (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 flex flex-col gap-1.5">
                  <div className="flex items-center gap-1.5 text-amber-400 text-xs font-bold">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>Предупреждения валидатора:</span>
                  </div>
                  <ul className="text-[11px] text-slate-300 list-disc pl-4 space-y-1 font-mono">
                    {activeSegmentErrors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* AI helper block */}
              <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-lg p-3 flex flex-col gap-3">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-bold">
                    <Sparkles className="h-4 w-4" />
                    <span>Ассистент ИИ (Gemini-3.5)</span>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <button
                      onClick={triggerAiCorrection}
                      disabled={aiLoading}
                      className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] px-2.5 py-1 rounded font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {aiLoading ? 'Загрузка...' : 'Автоисправление'}
                    </button>
                    
                    <button
                      onClick={triggerAiRuleCheck}
                      disabled={aiLoading}
                      className="bg-slate-800 hover:bg-slate-700 text-[10px] text-emerald-300 border border-emerald-500/20 px-2.5 py-1 rounded font-bold cursor-pointer disabled:opacity-50"
                    >
                      Проверить правила
                    </button>
                  </div>
                </div>

                {aiReport && (
                  <div className="bg-slate-950 rounded p-2.5 border border-slate-800/80 text-[11px] font-mono text-slate-300 whitespace-pre-line">
                    {aiReport}
                  </div>
                )}
              </div>

              {/* Verifier comments inside active segment view if role is verifier */}
              {activeSegment.comments && activeSegment.comments.length > 0 && (
                <div className="bg-blue-500/5 border border-blue-500/20 rounded-lg p-3">
                  <span className="text-[11px] font-bold text-blue-400 block mb-1.5">Замечания верификатора:</span>
                  <div className="space-y-2">
                    {activeSegment.comments.map(c => (
                      <div key={c.id} className="text-xs bg-slate-950 p-2 rounded border border-slate-800/50">
                        <div className="flex justify-between items-center text-[10px] text-slate-400 mb-1">
                          <span className="font-bold text-blue-300">{c.author}</span>
                          <span>{c.timestamp}</span>
                        </div>
                        <p className="text-slate-200 text-[11px]">{c.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-slate-900 rounded-xl p-8 border border-slate-800 text-center text-slate-400">
              <p>Создайте или выберите сегмент речи для редактирования.</p>
              <button
                onClick={createNewSegment}
                className="mt-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs px-3 py-1.5 rounded font-bold flex items-center gap-1.5 mx-auto cursor-pointer"
              >
                <Plus className="h-4 w-4" /> Добавить первый сегмент
              </button>
            </div>
          )}

          {/* 4. KEYBOARD SHORTCUTS PANEL */}
          <div className="bg-slate-900 rounded-xl p-4 border border-slate-800 flex justify-between items-center shadow shadow-slate-950">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-slate-400" />
              <div>
                <span className="text-xs font-bold text-slate-200">Быстрые горячие клавиши</span>
                <p className="text-[10px] text-slate-500">Ускоряют разметку в 2.5 раза на практике</p>
              </div>
            </div>
            <button
              onClick={() => setShowHotkeysModal(true)}
              className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-1.5 rounded-lg font-bold border border-slate-700 transition-all cursor-pointer"
            >
              Посмотреть список
            </button>
          </div>

        </div>

        {/* --- RIGHT HAND: SEGMENTS, GLOSSARY & WORKFLOWS (35% width) --- */}
        <div className="w-[35%] flex flex-col min-h-0 bg-slate-900/40 p-5 gap-4 overflow-y-auto">
          
          {/* A. WORKFLOW PANEL (ANNOTATOR CHECKLIST OR VERIFIER DECISION) */}
          {role === 'annotator' && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col gap-3 shadow-lg">
              <span className="text-xs text-emerald-400 font-bold uppercase tracking-wider">Рабочий процесс разметчика</span>
              <p className="text-[11px] text-slate-400 leading-snug">
                Выполните проверку по чек-листу качества перед отправкой задачи на верификацию.
              </p>

              {/* Checklist items */}
              <div className="flex flex-col gap-2 bg-slate-950 p-3 rounded-lg border border-slate-800/80">
                <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer hover:text-white">
                  <input
                    type="checkbox"
                    checked={checklist.listenToEnd}
                    onChange={(e) => setChecklist(prev => ({ ...prev, listenToEnd: e.target.checked }))}
                    className="accent-emerald-500 h-4 w-4 shrink-0 rounded"
                  />
                  <span>Запись прослушана полностью</span>
                </label>
                
                <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer hover:text-white">
                  <input
                    type="checkbox"
                    checked={checklist.allSegmentsChecked}
                    onChange={(e) => setChecklist(prev => ({ ...prev, allSegmentsChecked: e.target.checked }))}
                    className="accent-emerald-500 h-4 w-4 shrink-0 rounded"
                  />
                  <span>Все сегменты выровнены во времени</span>
                </label>

                <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer hover:text-white">
                  <input
                    type="checkbox"
                    checked={checklist.glossaryVerified}
                    onChange={(e) => setChecklist(prev => ({ ...prev, glossaryVerified: e.target.checked }))}
                    className="accent-emerald-500 h-4 w-4 shrink-0 rounded"
                  />
                  <span>Термины глоссария зафиксированы</span>
                </label>
              </div>

              <button
                onClick={() => {
                  const hasUnchecked = Object.values(checklist).some(val => !val);
                  if (hasUnchecked) {
                    alert('Пожалуйста, подтвердите все пункты чек-листа перед отправкой на проверку.');
                    return;
                  }
                  setTaskStatus('На проверке');
                  addAuditLog('Отправка на проверку', 'Задача отправлена верификатору. Ожидайте подтверждения.');
                  setAiNotification('Задача отправлена на проверку!');
                  setTimeout(() => setAiNotification(null), 3000);
                }}
                disabled={taskStatus === 'На проверке'}
                className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold py-2.5 px-4 rounded-lg text-xs flex items-center justify-center gap-2 cursor-pointer transition-all shadow-lg shadow-emerald-950/20"
              >
                <CheckCircle className="h-4 w-4" />
                {taskStatus === 'На проверке' ? 'Уже на проверке' : 'Отправить на проверку верификатору'}
              </button>
            </div>
          )}

          {role === 'verifier' && (
            <div className="bg-slate-900 border border-blue-900/30 rounded-xl p-4 flex flex-col gap-3 shadow-lg">
              <span className="text-xs text-blue-400 font-bold uppercase tracking-wider">Кабинет Верификатора</span>
              <p className="text-[11px] text-slate-400 leading-snug">
                Оцените точность границ и транскрипции. Добавьте замечания или примите задачу.
              </p>

              {/* Add comment to active segment form */}
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-850 flex flex-col gap-2">
                <span className="text-[10px] text-slate-400 font-bold uppercase">Добавить замечание к сегменту #{activeSegmentId}:</span>
                <div className="flex gap-1.5">
                  <input
                    id="verifier_comment_input"
                    type="text"
                    placeholder="Например: Неверное окончание, опечатка..."
                    className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs text-slate-200 flex-1 focus:outline-none"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const val = (e.target as HTMLInputElement).value;
                        if (!val.trim()) return;
                        
                        const comment = {
                          id: 'c_' + Date.now(),
                          author: 'Верификатор',
                          text: val,
                          timestamp: new Date().toLocaleTimeString('ru-RU') + ' ' + new Date().toLocaleDateString('ru-RU')
                        };

                        const updated = segments.map(s => {
                          if (s.id === activeSegmentId) {
                            return { ...s, comments: [...(s.comments || []), comment] };
                          }
                          return s;
                        });
                        saveState(updated, 'Комментарий верификатора', `К сегменту #${activeSegmentId} добавлен комментарий: ${val}`);
                        (e.target as HTMLInputElement).value = '';
                      }
                    }}
                  />
                  <button
                    onClick={() => {
                      const input = document.getElementById('verifier_comment_input') as HTMLInputElement;
                      const val = input?.value;
                      if (!val || !val.trim()) return;
                      
                      const comment = {
                        id: 'c_' + Date.now(),
                        author: 'Верификатор',
                        text: val,
                        timestamp: new Date().toLocaleTimeString('ru-RU') + ' ' + new Date().toLocaleDateString('ru-RU')
                      };

                      const updated = segments.map(s => {
                        if (s.id === activeSegmentId) {
                          return { ...s, comments: [...(s.comments || []), comment] };
                        }
                        return s;
                      });
                      saveState(updated, 'Комментарий верификатора', `К сегменту #${activeSegmentId} добавлен комментарий: ${val}`);
                      input.value = '';
                    }}
                    className="bg-blue-600 hover:bg-blue-500 text-white text-[10px] px-2.5 py-1 rounded font-bold cursor-pointer"
                  >
                    ОК
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 mt-1">
                <button
                  onClick={() => {
                    setTaskStatus('На доработке');
                    addAuditLog('Возврат на доработку', 'Задача возвращена разметчику с замечаниями');
                    setAiNotification('Задача возвращена на доработку');
                    setTimeout(() => setAiNotification(null), 3000);
                  }}
                  className="bg-red-950/40 text-red-400 border border-red-900/30 hover:bg-red-900/20 text-xs font-bold py-2 rounded-lg cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <X className="h-4 w-4" /> Вернуть разметчику
                </button>

                <button
                  onClick={() => {
                    setTaskStatus('Принята');
                    addAuditLog('Приемка задачи', 'Задача полностью одобрена и принята верификатором');
                    setAiNotification('Проект успешно принят!');
                    setTimeout(() => setAiNotification(null), 3000);
                  }}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-2 rounded-lg cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Check className="h-4 w-4" /> Одобрить и Принять
                </button>
              </div>
            </div>
          )}

          {role === 'admin' && (
            <div className="bg-slate-900 border border-purple-900/30 rounded-xl p-4 flex flex-col gap-3 shadow-lg">
              <span className="text-xs text-purple-400 font-bold uppercase tracking-wider">Панель Администратора</span>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-500 font-bold uppercase block">Спикеров в базе</span>
                  <span className="text-xl font-black text-emerald-400">{speakers.length}</span>
                </div>
                
                <div className="bg-slate-950 p-2.5 rounded border border-slate-800">
                  <span className="text-[10px] text-slate-500 font-bold uppercase block">Глоссарий</span>
                  <span className="text-xl font-black text-blue-400">{glossary.length} терм.</span>
                </div>
              </div>

              {/* Add Speaker Form */}
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800/80 flex flex-col gap-2">
                <span className="text-[10px] text-slate-400 font-bold uppercase">Добавить Спикера/Голос</span>
                <div className="flex gap-2">
                  <input
                    id="new_speaker_name"
                    type="text"
                    placeholder="Имя спикера..."
                    className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs text-slate-200 flex-1 focus:outline-none"
                  />
                  <button
                    onClick={() => {
                      const input = document.getElementById('new_speaker_name') as HTMLInputElement;
                      const name = input?.value?.trim();
                      if (!name) return;

                      const colors = ['#f59e0b', '#ec4899', '#06b6d4', '#e11d48', '#14b8a6'];
                      const randColor = colors[speakers.length % colors.length];

                      const spk: Speaker = {
                        id: 'spk_' + (speakers.length + 1),
                        display_name: name,
                        color: randColor
                      };

                      setSpeakers(prev => [...prev, spk]);
                      addAuditLog('Добавлен спикер', `В проект добавлен новый спикер: ${name}`);
                      input.value = '';
                    }}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs px-3 rounded font-bold cursor-pointer"
                  >
                    + Добавить
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* B. LIST OF SEGMENTS */}
          <div className="bg-slate-900 rounded-xl p-4 border border-slate-800 flex flex-col gap-3 shadow-lg flex-1 min-h-[180px]">
            <div className="flex justify-between items-center">
              <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Сегменты Речи ({filteredSegments.length})</span>
              <button
                onClick={createNewSegment}
                className="bg-slate-800 hover:bg-slate-700 text-[10px] text-emerald-400 border border-slate-700 px-2.5 py-1 rounded font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Добавить
              </button>
            </div>

            {/* Segment Search Input */}
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                placeholder="Поиск по фразам..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-slate-950 border border-slate-850 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 w-full"
              />
            </div>

            {/* Scrollable listing */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
              {filteredSegments.map(seg => {
                const spk = speakers.find(s => s.id === seg.speaker_id);
                const isActive = seg.id === activeSegmentId;
                const hasWarning = seg.text.trim() === '' || (seg.end_time - seg.start_time) < 0.5;

                return (
                  <div
                    key={seg.id}
                    onClick={() => { setActiveSegmentId(seg.id); seekTo(seg.start_time); }}
                    className={`p-3 rounded-lg border text-left cursor-pointer transition-all flex flex-col gap-2 ${
                      isActive 
                        ? 'bg-slate-800 border-emerald-500/80 shadow-md shadow-emerald-950/20' 
                        : 'bg-slate-950/60 hover:bg-slate-800/40 border-slate-850'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: spk?.color }} />
                        <span className="text-[10px] font-bold text-slate-300">{spk ? spk.display_name.split(' ')[0] : 'Спикер'}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-slate-500">
                          {seg.start_time.toFixed(1)}s - {seg.end_time.toFixed(1)}s
                        </span>
                        {hasWarning && (
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                        )}
                        {seg.status === 'checked' && (
                          <CheckCircle className="h-3.5 w-3.5 text-emerald-500 fill-emerald-500/10" />
                        )}
                      </div>
                    </div>

                    <p className={`text-xs leading-relaxed truncate-2-lines ${!seg.text ? 'text-slate-600 italic' : 'text-slate-300'}`}>
                      {seg.text || '[ Пустой сегмент ]'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* C. TERMINOLOGY DICTIONARY GLOSSARY */}
          <div className="bg-slate-900 rounded-xl p-4 border border-slate-800 flex flex-col gap-3 shadow-lg h-[240px]">
            <div className="flex justify-between items-center">
              <span className="text-xs text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                <BookOpen className="h-4 w-4 text-emerald-400" />
                Термины и Глоссарий
              </span>
            </div>

            {/* Mini Form to add Term */}
            <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-850 flex flex-col gap-2">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="Новое слово (напр. TATLIN)"
                  value={newTermValue}
                  onChange={(e) => setNewTermValue(e.target.value)}
                  className="bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs text-slate-200 flex-1 focus:outline-none"
                />
                
                <select
                  value={newTermType}
                  onChange={(e) => setNewTermType(e.target.value as any)}
                  className="bg-slate-900 border border-slate-800 rounded px-1 text-[10px] text-slate-400"
                >
                  <option value="brand">Бренд</option>
                  <option value="technical">Термин</option>
                  <option value="abbreviation">Аббр.</option>
                </select>

                <button
                  onClick={handleAddTerm}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs px-2.5 py-1 rounded font-bold cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {/* List of terms */}
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 text-xs custom-scrollbar">
              {glossary.map(term => (
                <div key={term.id} className="bg-slate-950 p-2 rounded border border-slate-850 flex justify-between items-center">
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-200 font-mono">{term.value}</span>
                      <span className="text-[9px] bg-slate-800 text-slate-400 px-1.5 py-0.2 rounded font-medium">{term.type}</span>
                    </div>
                    {term.comment && <span className="text-[10px] text-slate-500">{term.comment}</span>}
                  </div>

                  <div className="flex items-center gap-1">
                    {term.status === 'approved' ? (
                      <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">Одобрен</span>
                    ) : term.status === 'new' ? (
                      <div className="flex gap-1">
                        <button
                          onClick={() => handleUpdateTermStatus(term.id, 'approved')}
                          className="bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 p-1 rounded cursor-pointer"
                          title="Одобрить"
                        >
                          <Check className="h-3 w-3" />
                        </button>
                        <button
                          onClick={() => handleUpdateTermStatus(term.id, 'rejected')}
                          className="bg-red-500/20 text-red-400 hover:bg-red-500/30 p-1 rounded cursor-pointer"
                          title="Отклонить"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-[10px] text-red-400 font-bold bg-red-500/10 px-1.5 py-0.5 rounded">Отклонен</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      </main>

      {/* --- RECENT ACTIONS AND AUDIT LOG SYSTEM BAR --- */}
      <footer className="bg-slate-900 border-t border-slate-800 px-6 py-3 flex justify-between items-center gap-3 text-[10px] text-slate-500 shrink-0">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-slate-400" />
          <span className="font-bold text-slate-400 uppercase tracking-wider mr-2">Последнее действие:</span>
          <span className="text-slate-300 font-mono">
            {auditLogs.length > 0 ? `[${auditLogs[0].timestamp}] ${auditLogs[0].user}: ${auditLogs[0].action} – ${auditLogs[0].details}` : 'Действий пока нет'}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {/* Quick undo/redo */}
          <button
            onClick={handleUndo}
            disabled={historyIndex <= 0}
            className="text-[10px] hover:text-slate-300 text-slate-400 font-bold bg-slate-850 px-2 py-1 rounded border border-slate-800 cursor-pointer disabled:opacity-40"
          >
            Ctrl+Z Отмена
          </button>
          
          <button
            onClick={handleRedo}
            disabled={historyIndex >= historyStack.length - 1}
            className="text-[10px] hover:text-slate-300 text-slate-400 font-bold bg-slate-850 px-2 py-1 rounded border border-slate-800 cursor-pointer disabled:opacity-40"
          >
            Ctrl+Y Повтор
          </button>
        </div>
      </footer>

      {/* --- HOTKEYS REFERENCE DIALOG / MODAL --- */}
      {showHotkeysModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl max-w-md w-full shadow-2xl relative">
            <button
              onClick={() => setShowHotkeysModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            
            <div className="flex items-center gap-2 mb-4">
              <HelpCircle className="h-6 w-6 text-emerald-400" />
              <h3 className="text-base font-bold text-slate-100">Горячие Клавиши Управления</h3>
            </div>

            <div className="space-y-3 text-xs leading-relaxed text-slate-300">
              <div className="flex justify-between border-b border-slate-800/80 pb-2">
                <span className="font-mono bg-slate-950 px-2 py-1 rounded border border-slate-800 text-emerald-400 font-bold">Space</span>
                <span>Воспроизведение / Пауза</span>
              </div>
              <div className="flex justify-between border-b border-slate-800/80 pb-2">
                <span className="font-mono bg-slate-950 px-2 py-1 rounded border border-slate-800 text-emerald-400 font-bold">Tab</span>
                <span>Перейти на следующий сегмент</span>
              </div>
              <div className="flex justify-between border-b border-slate-800/80 pb-2">
                <span className="font-mono bg-slate-950 px-2 py-1 rounded border border-slate-800 text-emerald-400 font-bold">Shift + Tab</span>
                <span>Перейти на предыдущий сегмент</span>
              </div>
              <div className="flex justify-between border-b border-slate-800/80 pb-2">
                <span className="font-mono bg-slate-950 px-2 py-1 rounded border border-slate-800 text-emerald-400 font-bold">Ctrl + ← / →</span>
                <span>Перемотать на 2 сек назад/вперед</span>
              </div>
              <div className="flex justify-between border-b border-slate-800/80 pb-2">
                <span className="font-mono bg-slate-950 px-2 py-1 rounded border border-slate-800 text-emerald-400 font-bold">Ctrl + Shift + S</span>
                <span>Разрезать сегмент пополам</span>
              </div>
              <div className="flex justify-between border-b border-slate-800/80 pb-2">
                <span className="font-mono bg-slate-950 px-2 py-1 rounded border border-slate-800 text-emerald-400 font-bold">Ctrl + Shift + D</span>
                <span>Удалить текущий сегмент</span>
              </div>
              <div className="flex justify-between">
                <span className="font-mono bg-slate-950 px-2 py-1 rounded border border-slate-800 text-emerald-400 font-bold">Ctrl + Z / Y</span>
                <span>Отмена / Повтор действия</span>
              </div>
            </div>

            <button
              onClick={() => setShowHotkeysModal(false)}
              className="mt-6 w-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold py-2 rounded-lg text-xs cursor-pointer transition-all border border-slate-700"
            >
              Закрыть памятку
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
