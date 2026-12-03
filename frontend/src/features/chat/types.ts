import { Feather } from "@expo/vector-icons";

export interface ChatAction {
  type:
    | "NONE"
    | "OPEN_MAP_3D"
    | "OPEN_SCHEDULE"
    | "OPEN_GRADES"
    | "OPEN_TUITION"
    | "OPEN_SOS"
    | "OPEN_FEEDBACK"
    | "OPEN_PROFILE"
    | "OPEN_SETTINGS"
    | "OPEN_CHANGE_PASSWORD"
    | "OPEN_NEWS"
    | "CONTACT_SUPPORT";
  target_id: string | null;
}

export interface ChatArticleAttachment {
  title: string;
  url: string;
  size?: string;
  isPdf?: boolean;
}

export interface ChatArticleCard {
  id: string | number;
  guid?: string;
  type: "news" | "announcement";
  badge?: string;
  title: string;
  summary?: string;
  content?: string;
  date?: string;
  sender?: string;
  author?: string;
  category?: string;
  sourceName?: string;
  imageUrl?: string;
  link: string;
  attachments?: ChatArticleAttachment[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  intent?: string;
  article?: ChatArticleCard;
  action?: ChatAction;
  suggested_questions?: string[];
  engine?: string;
  timestamp: string;
}

export interface ChatSuggestion {
  id: string;
  text: string;
  icon: string;
}

export interface StudentChatContext {
  mssv?: string;
  name?: string;
  todaySchedule?: {
    time?: string;
    course?: string;
    subject?: string;
    room?: string;
    lecturer?: string;
  }[];
  hasCheckedSchedule?: boolean;
  gpaSummary?: {
    gpa10?: string;
    gpa4?: string;
    totalCredits?: number | string;
    rank?: string;
  };
  recentGrades?: {
    name?: string;
    ten_hp?: string;
    course?: string;
    so_tin_chi?: number;
    diem_dbp?: number | null;
    diem_thi1?: number | null;
    diem_thi2?: number | null;
    grade10?: number;
    diem_hp?: number | null;
    total?: number;
    gradeLetter?: string;
    diem_chu?: string;
    letter?: string;
    hoc_ky?: string;
    hoc_phi?: string;
  }[];
  goalTarget?: {
    targetGpa?: number;
    remainingNewCredits?: number;
  };
}

export interface ChatbotResponse {
  success: boolean;
  intent?: string;
  reply: string;
  article?: ChatArticleCard;
  action?: ChatAction;
  suggested_questions?: string[];
  engine?: string;
  error?: string;
}

export interface WelcomeCategory {
  title: string;
  icon: keyof typeof Feather.glyphMap;
  questions: string[];
}
