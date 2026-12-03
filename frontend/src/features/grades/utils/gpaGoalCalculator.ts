export interface GoalGradeInput {
  code?: string;
  name: string;
  credits: number;
  grade10: number;
  gradeLetter: string;
  semester: string;
}

export interface ImprovableCourse extends GoalGradeInput {
  key: string;
  currentPoint4: number;
  maxGainPoints: number;
  tierPriority: number; // 0 = F, 1 = D, 2 = C, 3 = B
}

export interface TranscriptAnalysis {
  currentGpa4: number;
  currentGpa10: number;
  gradedCredits: number;
  accumulatedCredits: number;
  inProgressCredits: number;
  failedCredits: number;
  totalPoints4: number;
  gradeCounts: Record<'A' | 'B' | 'C' | 'D' | 'F' | 'P' | 'X', number>;
  improvableCourses: ImprovableCourse[];
}

export interface GoalPreset {
  id: 'kha' | 'gioi' | 'xuatsac';
  label: string;
  gpa: number;
  color: string;
}

export const GPA_GOAL_PRESETS: GoalPreset[] = [
  { id: 'kha', label: 'Khá', gpa: 2.5, color: '#F59E0B' },
  { id: 'gioi', label: 'Giỏi', gpa: 3.2, color: '#3B82F6' },
  { id: 'xuatsac', label: 'Xuất sắc', gpa: 3.6, color: '#10B981' },
];

export interface GoalSimulationResult {
  targetGpa: number;
  targetLabel: string;
  alreadyReached: boolean;
  maxGpaAllANewOnly: number;
  canReachAllANewOnly: boolean;
  requiredNewCreditsAvg: number | null;
  creditsANeeded: number;
  creditsBNeeded: number;
  creditsCNeeded: number;
  deficitPointsAfterAllA: number;
  extraACreditsIfNoRetake: number | null;
  optimalRetakes: ImprovableCourse[];
  optimalRetakeCredits: number;
  optimalRetakeGain: number;
  canReachWithOptimalRetakes: boolean;
  gpaWithOptimalRetakes: number;
  selectedRetakeCount: number;
  selectedRetakeCredits: number;
  selectedRetakeGain: number;
  simulatedGpa: number;
  simulatedRank: { label: string; color: string };
  simulatedReached: boolean;
}

export function normalizeLetter(letter?: string, grade10?: number): 'A' | 'B' | 'C' | 'D' | 'F' | 'P' | 'X' {
  const uc = (letter || '').toUpperCase().trim();
  if (uc === 'A' || uc === 'B' || uc === 'C' || uc === 'D' || uc === 'F' || uc === 'P' || uc === 'X') {
    return uc;
  }
  if (grade10 !== undefined && grade10 !== null && !isNaN(Number(grade10)) && Number(grade10) > 0) {
    const s = Number(grade10);
    if (s >= 8.5) return 'A';
    if (s >= 7.0) return 'B';
    if (s >= 5.5) return 'C';
    if (s >= 4.0) return 'D';
    return 'F';
  }
  return 'X';
}

export function letterToPoint4(letter: 'A' | 'B' | 'C' | 'D' | 'F' | 'P' | 'X', grade10?: number): number {
  if (letter === 'A') return 4.0;
  if (letter === 'B') return 3.0;
  if (letter === 'C') return 2.0;
  if (letter === 'D') return 1.0;
  if (letter === 'F') return 0.0;
  if (letter === 'P' || letter === 'X') return 0.0;
  const s = Number(grade10 || 0);
  if (s >= 8.5) return 4.0;
  if (s >= 7.0) return 3.0;
  if (s >= 5.5) return 2.0;
  if (s >= 4.0) return 1.0;
  return 0.0;
}

export function getAcademicRankForGpa(gpa4: number): { label: string; color: string } {
  if (gpa4 >= 3.6) return { label: 'Xuất sắc', color: '#10B981' };
  if (gpa4 >= 3.2) return { label: 'Giỏi', color: '#3B82F6' };
  if (gpa4 >= 2.5) return { label: 'Khá', color: '#F59E0B' };
  if (gpa4 >= 2.0) return { label: 'Trung bình', color: '#6B7280' };
  return { label: 'Yếu', color: '#EF4444' };
}

export function getTargetTierLabel(targetGpa: number): string {
  if (targetGpa >= 3.6) return 'Xuất sắc';
  if (targetGpa >= 3.2) return 'Giỏi';
  if (targetGpa >= 2.5) return 'Khá';
  if (targetGpa >= 2.0) return 'Trung bình';
  return 'Mục tiêu';
}

export function getDefaultProgramCredits(accumulatedCredits: number, inProgressCredits: number): number {
  const projected = Math.max(0, accumulatedCredits) + Math.max(0, inProgressCredits);
  if (projected <= 125) return 130;
  return Math.min(180, Math.ceil(projected / 5) * 5);
}

export function getDefaultTargetGpa(currentGpa4: number): number {
  if (currentGpa4 >= 3.2) return 3.6;
  return 3.2;
}

export function analyzeCurrentTranscript(grades: GoalGradeInput[]): TranscriptAnalysis {
  const gradeCounts: Record<'A' | 'B' | 'C' | 'D' | 'F' | 'P' | 'X', number> = {
    A: 0,
    B: 0,
    C: 0,
    D: 0,
    F: 0,
    P: 0,
    X: 0,
  };

  let gradedCredits = 0;
  let accumulatedCredits = 0;
  let inProgressCredits = 0;
  let failedCredits = 0;
  let totalPoints4 = 0;
  let totalPoints10 = 0;
  const improvableCourses: ImprovableCourse[] = [];

  grades.forEach((item, idx) => {
    const credits = Number(item.credits) || 0;
    const letter = normalizeLetter(item.gradeLetter, item.grade10);
    gradeCounts[letter] += 1;

    const hasValidScore =
      letter !== 'X' &&
      letter !== 'P' &&
      (item.grade10 > 0 || letter === 'F' || ['A', 'B', 'C', 'D'].includes(letter));

    if (letter === 'X' || (!hasValidScore && letter !== 'P')) {
      inProgressCredits += credits;
      return;
    }

    if (letter !== 'F') {
      accumulatedCredits += credits;
    } else {
      failedCredits += credits;
    }

    if (letter === 'P') {
      return;
    }

    const p4 = letterToPoint4(letter, item.grade10);
    gradedCredits += credits;
    totalPoints4 += p4 * credits;
    totalPoints10 += (Number(item.grade10) || 0) * credits;

    if (p4 < 4.0 && credits > 0) {
      const tierPriority = letter === 'F' ? 0 : letter === 'D' ? 1 : letter === 'C' ? 2 : 3;
      improvableCourses.push({
        ...item,
        gradeLetter: letter,
        key: `${item.code || item.name}__${item.semester}__${idx}`,
        currentPoint4: p4,
        maxGainPoints: (4.0 - p4) * credits,
        tierPriority,
      });
    }
  });

  improvableCourses.sort((a, b) => {
    if (a.tierPriority !== b.tierPriority) return a.tierPriority - b.tierPriority;
    if (b.maxGainPoints !== a.maxGainPoints) return b.maxGainPoints - a.maxGainPoints;
    return a.grade10 - b.grade10;
  });

  return {
    currentGpa4: gradedCredits > 0 ? totalPoints4 / gradedCredits : 0,
    currentGpa10: gradedCredits > 0 ? totalPoints10 / gradedCredits : 0,
    gradedCredits,
    accumulatedCredits,
    inProgressCredits,
    failedCredits,
    totalPoints4,
    gradeCounts,
    improvableCourses,
  };
}

export function findOptimalRetakes(
  improvableCourses: ImprovableCourse[],
  deficitPoints: number
): ImprovableCourse[] {
  if (deficitPoints <= 1e-9 || improvableCourses.length === 0) return [];
  const chosen: ImprovableCourse[] = [];
  let accumulatedGain = 0;

  for (const course of improvableCourses) {
    if (accumulatedGain + 1e-9 >= deficitPoints) break;
    chosen.push(course);
    accumulatedGain += course.maxGainPoints;
  }

  return chosen;
}

export function simulateGoalPlan(params: {
  transcript: TranscriptAnalysis;
  targetGpa: number;
  remainingNewCredits: number;
  selectedRetakeKeys?: Set<string>;
}): GoalSimulationResult {
  const { transcript, targetGpa, remainingNewCredits, selectedRetakeKeys } = params;
  const { currentGpa4, gradedCredits, totalPoints4, improvableCourses } = transcript;
  const safeRemaining = Math.max(0, Math.round(remainingNewCredits));
  const totalDenom = gradedCredits + safeRemaining;
  const targetLabel = getTargetTierLabel(targetGpa);
  const alreadyReached = gradedCredits > 0 && currentGpa4 + 1e-9 >= targetGpa;

  // 1. Giả sử lấy điểm A (4.0) cho toàn bộ tín chỉ mới còn lại (chưa tính học cải thiện)
  const allANumerator = totalPoints4 + 4.0 * safeRemaining;
  const maxGpaAllANewOnly = totalDenom > 0 ? allANumerator / totalDenom : 0;
  const canReachAllANewOnly = totalDenom > 0 && maxGpaAllANewOnly + 1e-9 >= targetGpa;

  const requiredTotalPoints = targetGpa * totalDenom;
  const deficitPointsAfterAllA = Math.max(0, requiredTotalPoints - allANumerator);

  // 2. Điểm trung bình tối thiểu ở các tín chỉ mới còn lại để chạm mục tiêu (khi không học cải thiện)
  const requiredNewCreditsAvg =
    safeRemaining > 0 ? (requiredTotalPoints - totalPoints4) / safeRemaining : null;

  let creditsANeeded = 0;
  let creditsBNeeded = 0;
  let creditsCNeeded = 0;
  if (canReachAllANewOnly && safeRemaining > 0 && requiredNewCreditsAvg !== null && requiredNewCreditsAvg > 0) {
    if (requiredNewCreditsAvg > 3.0) {
      // Toàn A & B: tìm số TC A ít nhất sao cho GPA >= targetGpa
      for (let nA = 0; nA <= safeRemaining; nA++) {
        const nB = safeRemaining - nA;
        const gpa = (totalPoints4 + nA * 4.0 + nB * 3.0) / totalDenom;
        if (gpa + 1e-9 >= targetGpa) {
          creditsANeeded = nA;
          creditsBNeeded = nB;
          break;
        }
      }
    } else if (requiredNewCreditsAvg > 2.0) {
      for (let nB = 0; nB <= safeRemaining; nB++) {
        const nC = safeRemaining - nB;
        const gpa = (totalPoints4 + nB * 3.0 + nC * 2.0) / totalDenom;
        if (gpa + 1e-9 >= targetGpa) {
          creditsBNeeded = nB;
          creditsCNeeded = nC;
          break;
        }
      }
    } else {
      creditsCNeeded = safeRemaining;
    }
  }

  // 3. Nếu không học cải thiện thì cần thêm bao nhiêu TC điểm A ngoài kế hoạch?
  let extraACreditsIfNoRetake: number | null = null;
  if (!canReachAllANewOnly && targetGpa < 4.0) {
    const neededTotalNewA = Math.ceil((targetGpa * gradedCredits - totalPoints4) / (4.0 - targetGpa) - 1e-9);
    extraACreditsIfNoRetake = Math.max(0, neededTotalNewA - safeRemaining);
  }

  // 4. Lộ trình tối ưu học lại / học cải thiện lên A
  const optimalRetakes = findOptimalRetakes(improvableCourses, deficitPointsAfterAllA);
  const optimalRetakeCredits = optimalRetakes.reduce((sum, c) => sum + c.credits, 0);
  const optimalRetakeGain = optimalRetakes.reduce((sum, c) => sum + c.maxGainPoints, 0);
  const gpaWithOptimalRetakes = totalDenom > 0 ? (allANumerator + optimalRetakeGain) / totalDenom : 0;
  const canReachWithOptimalRetakes = totalDenom > 0 && gpaWithOptimalRetakes + 1e-9 >= targetGpa;

  // 5. Giả lập theo danh sách môn cải thiện người dùng đang tự chọn
  let selectedRetakeCount = 0;
  let selectedRetakeCredits = 0;
  let selectedRetakeGain = 0;
  if (selectedRetakeKeys && selectedRetakeKeys.size > 0) {
    for (const c of improvableCourses) {
      if (selectedRetakeKeys.has(c.key)) {
        selectedRetakeCount += 1;
        selectedRetakeCredits += c.credits;
        selectedRetakeGain += c.maxGainPoints;
      }
    }
  }

  const simulatedGpa = totalDenom > 0 ? (allANumerator + selectedRetakeGain) / totalDenom : 0;
  const simulatedReached = totalDenom > 0 && simulatedGpa + 1e-9 >= targetGpa;

  return {
    targetGpa,
    targetLabel,
    alreadyReached,
    maxGpaAllANewOnly,
    canReachAllANewOnly,
    requiredNewCreditsAvg,
    creditsANeeded,
    creditsBNeeded,
    creditsCNeeded,
    deficitPointsAfterAllA,
    extraACreditsIfNoRetake,
    optimalRetakes,
    optimalRetakeCredits,
    optimalRetakeGain,
    canReachWithOptimalRetakes,
    gpaWithOptimalRetakes,
    selectedRetakeCount,
    selectedRetakeCredits,
    selectedRetakeGain,
    simulatedGpa,
    simulatedRank: getAcademicRankForGpa(simulatedGpa),
    simulatedReached,
  };
}
