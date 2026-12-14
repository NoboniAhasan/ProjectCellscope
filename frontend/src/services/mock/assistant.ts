import { PRESETS, POLARITY_LABEL } from '../../lib/presets';
import { summarize } from '../../lib/geometry';
import type { AnalysisRun, CellMeasurement, QualityWarning } from '../../types';

type Lang = 'en' | 'bn';

const EN_DISCLAIMER = 'This is an educational explanation, not scientific or medical advice.';
const BN_DISCLAIMER = 'এটি শুধুমাত্র শিক্ষামূলক ব্যাখ্যা; বৈজ্ঞানিক বা চিকিৎসা পরামর্শ নয়।';

const has = (q: string, words: string[]) => words.some((w) => q.includes(w));

export function mockExplain(
  question: string,
  lang: Lang,
  run: AnalysisRun,
  ms: CellMeasurement[],
  warnings: QualityWarning[],
): string {
  const q = question.toLowerCase();
  const s = summarize(ms);
  const preset = PRESETS[run.parameters.preset].name;
  const pol = POLARITY_LABEL[run.parameters.polarity];
  const area = s.meanArea.toFixed(0);
  const circ = s.meanCircularity.toFixed(2);

  if (lang === 'bn') {
    let body: string;
    if (has(q, ['circular', 'বৃত্ত', 'গোল'])) {
      body = 'বৃত্তাকারতা (circularity) = 4π × ক্ষেত্রফল ÷ পরিসীমা²। ১ এর কাছাকাছি মানে আকৃতি প্রায় গোলাকার; কম মান মানে আকৃতি লম্বাটে বা অমসৃণ।';
    } else if (has(q, ['warning', 'সতর্ক'])) {
      body = warnings.length
        ? `এই রানে ${warnings.length}টি সতর্কতা আছে: ` + warnings.map((w) => w.message).join(' ') + ' উপরের পরামর্শগুলো অনুসরণ করে আবার চালিয়ে দেখুন।'
        : 'এই রানে কোনো মান-সংক্রান্ত সতর্কতা নেই।';
    } else if (has(q, ['not detected', 'missed', 'why', 'কেন', 'শনাক্ত'])) {
      body = 'কিছু বস্তু শনাক্ত না হওয়ার সাধারণ কারণ: কম কনট্রাস্ট, ভুল পোলারিটি, ন্যূনতম/সর্বোচ্চ ক্ষেত্রফলের সীমা, বা ঝাপসা ছবি। পোলারিটি বা প্রিসেট বদলে আবার চালান, অথবা ম্যানুয়ালি বস্তু যোগ করে নতুন ভার্সন সেভ করুন।';
    } else if (has(q, ['area', 'px', 'ক্ষেত্রফল'])) {
      body = 'ক্ষেত্রফল px² এককে দেওয়া হয়েছে কারণ ছবিটি ক্যালিব্রেট করা হয়নি। মাইক্রোমিটারে রূপান্তর করতে স্কেল জানা দরকার।';
    } else {
      body = `এই বিশ্লেষণে মোট ${s.count}টি প্রার্থী বস্তু (candidate cells) শনাক্ত হয়েছে। গড় ক্ষেত্রফল প্রায় ${area} px², গড় বৃত্তাকারতা ${circ}। প্রিসেট: ${preset}, পোলারিটি: ${pol}।`;
    }
    return `${body}\n\n${BN_DISCLAIMER}`;
  }

  let body: string;
  if (has(q, ['circular'])) {
    body = `Circularity is 4π × area ÷ perimeter². A value near 1 means the outline is almost a perfect circle; lower values mean elongated or irregular shapes. In this run the average is ${circ}.`;
  } else if (has(q, ['warning'])) {
    body = warnings.length
      ? `This run raised ${warnings.length} warning${warnings.length > 1 ? 's' : ''}: ` +
        warnings.map((w) => `${w.message} (${w.suggestion})`).join(' ')
      : 'No quality warnings were raised for this run, which suggests the image and settings are a reasonable match.';
  } else if (has(q, ['not detected', 'missed', 'why', 'missing'])) {
    body =
      `Objects are commonly missed when contrast is low, the polarity is wrong, the min/max area range excludes them, or the image is blurry. ` +
      `This run used “${preset}” with ${pol.toLowerCase()} polarity and an area range of ${run.parameters.minArea}–${run.parameters.maxArea} px². ` +
      `Try switching polarity or preset, or add missed objects manually and save a new version.`;
  } else if (has(q, ['area', 'px', 'unit', 'size'])) {
    body = `Areas are reported in px² because the image is not calibrated. The mean candidate-object area here is about ${area} px². To convert to µm² you would need the microscope's pixel scale.`;
  } else if (has(q, ['preset', 'polarity', 'setting'])) {
    body = `This run used the “${preset}” preset (${pol.toLowerCase()}), blur σ ${run.parameters.blurSigma}, and Otsu thresholding. Presets are just bundles of these parameters.`;
  } else {
    body = `This analysis found ${s.count} candidate objects with a mean area of about ${area} px² and mean circularity ${circ}. They are candidates only — automated detection can be wrong, so review the outlines before relying on the numbers.`;
  }
  return `${body}\n\n${EN_DISCLAIMER}`;
}
