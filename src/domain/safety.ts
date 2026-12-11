import type { ScreeningLevel, ScreeningResult } from './types';

// Readiness questions paraphrased from the PAR-Q+ general health section
// (PAR-Q+ Collaboration, www.eparmedx.com). The app does not diagnose: any "yes"
// limits intensity and recommends a check with a doctor; two answers stop plan creation.

export interface ScreeningQuestion {
  id: string;
  text: string;
  /** a "yes" stops plan creation until a doctor clears the user */
  stops?: boolean;
  /** only asked of women aged 15-50 */
  pregnancyOnly?: boolean;
}

export const SCREENING_QUESTIONS: ScreeningQuestion[] = [
  { id: 'heart', text: 'Bác sĩ từng nói bạn có bệnh tim hoặc huyết áp cao?' },
  {
    id: 'chest_pain',
    text: 'Bạn có bị đau ngực khi nghỉ ngơi, khi sinh hoạt hằng ngày hoặc khi vận động?',
    stops: true,
  },
  { id: 'dizzy', text: 'Trong 12 tháng qua, bạn có từng mất thăng bằng vì chóng mặt hoặc ngất?' },
  { id: 'chronic', text: 'Bạn có bệnh mạn tính nào khác (ví dụ tiểu đường, hen suyễn, bệnh thận) đã được chẩn đoán?' },
  { id: 'meds', text: 'Bạn đang dùng thuốc kê đơn cho một bệnh mạn tính?' },
  {
    id: 'joint',
    text: 'Trong 12 tháng qua, bạn có vấn đề về xương, khớp hoặc cơ có thể nặng hơn khi tập?',
  },
  {
    id: 'supervised',
    text: 'Bác sĩ từng dặn bạn chỉ nên vận động khi có nhân viên y tế giám sát?',
    stops: true,
  },
  { id: 'surgery', text: 'Bạn có phẫu thuật hoặc chấn thương nặng trong 3 tháng gần đây?' },
  { id: 'pregnant', text: 'Bạn đang mang thai hoặc vừa sinh trong 6 tháng qua?', pregnancyOnly: true },
];

export type ScreeningAnswers = Record<string, boolean>;

const REASON: Record<string, string> = {
  heart: 'Có tiền sử tim mạch hoặc huyết áp cao',
  chest_pain: 'Đau ngực',
  dizzy: 'Chóng mặt hoặc ngất trong 12 tháng qua',
  chronic: 'Có bệnh mạn tính',
  meds: 'Đang dùng thuốc cho bệnh mạn tính',
  joint: 'Có vấn đề xương, khớp hoặc cơ',
  supervised: 'Bác sĩ yêu cầu tập có giám sát y tế',
  surgery: 'Phẫu thuật hoặc chấn thương gần đây',
  pregnant: 'Đang mang thai hoặc sau sinh',
};

export function evaluateScreening(answers: ScreeningAnswers, now = new Date()): ScreeningResult {
  let level: ScreeningLevel = 'clear';
  const reasons: string[] = [];
  for (const q of SCREENING_QUESTIONS) {
    if (!answers[q.id]) continue;
    reasons.push(REASON[q.id] ?? q.id);
    if (q.stops) level = 'stop';
    else if (level === 'clear') level = 'caution';
  }
  return { level, reasons, answeredAt: now.toISOString() };
}

export function screeningAdvice(result: ScreeningResult): string {
  switch (result.level) {
    case 'clear':
      return 'Bạn có thể bắt đầu tập. Tăng dần độ khó và dừng ngay nếu thấy đau ngực, khó thở bất thường, chóng mặt hoặc đau khớp nhói.';
    case 'caution':
      return 'Hãy hỏi ý kiến bác sĩ trước khi tập nặng. Trong lúc chờ, app chỉ xếp bài nhẹ, không bật nhảy, và luôn để dư sức (không tập tới kiệt sức).';
    case 'stop':
      return 'App sẽ không tạo kế hoạch cho đến khi bác sĩ cho phép bạn tập. Nếu đang đau ngực, hãy gọi cấp cứu 115.';
  }
}

/** Symptoms that end a workout at once, shown in the player. */
export const STOP_SIGNS = [
  'Đau hoặc tức ngực',
  'Khó thở bất thường, không nói được thành câu',
  'Chóng mặt, choáng váng, nhìn mờ',
  'Tim đập rất nhanh hoặc loạn nhịp',
  'Đau nhói ở khớp (khác với mỏi cơ)',
];
