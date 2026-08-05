// ─────────────────────────────────────────────
//  CAPTIONS — customized for Lovable marketing
// ─────────────────────────────────────────────

const BASE_CAPTIONS = [
  'I cannot believe how good lovable.dev is',
  'Lovable is insane',
  'Lovable is printing',
  'Lovable is printinggggg',
  'Lovable is printingg ',
  'Lovable is printing this summer',
  'Lovable is the method',
  'Lovable is the methoddd',
  'Lovable is the method this summer',
  'Lovable is amazing',
  'Lovable makes insane websites',
  'Lovable is awesome',
  'Lovable is just amazing',
  'Lovable is the best thing made ever'
];

const OPTIONAL_HASHTAGS = [
  '#webdesign', '#webdevelopment', '#frontend', '#software', '#html', '#css', '#react'
];

const FIRST_COMMENTS = [
  'Comment "Lovable" and Ill send you the prompt I use',
  'Comment "app" and Ill send you the prompt I use',
  'Comment "build" and Ill send you the prompt I use',
  'Comment "prompt" and Ill send you the prompt I use',
  'Comment "business" and Ill send you the prompt I use'
];

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getRandomCaption() {
  const base = pickRandom(BASE_CAPTIONS);
  
  // Pick 3 random optional hashtags
  const shuffledTags = [...OPTIONAL_HASHTAGS].sort(() => 0.5 - Math.random());
  const selectedTags = shuffledTags.slice(0, 3).join(' ');

  return `${base}\n\n#lovablepartner ${selectedTags}`;
}

function getRandomComment() {
  return pickRandom(FIRST_COMMENTS);
}

const recentCaptionIndices = [];
function getUniqueCaption(avoidLast = 3) {
  let index;
  let attempts = 0;
  do {
    index = Math.floor(Math.random() * BASE_CAPTIONS.length);
    attempts++;
  } while (recentCaptionIndices.includes(index) && attempts < 20);

  recentCaptionIndices.push(index);
  if (recentCaptionIndices.length > avoidLast) recentCaptionIndices.shift();

  const base = BASE_CAPTIONS[index];
  
  const shuffledTags = [...OPTIONAL_HASHTAGS].sort(() => 0.5 - Math.random());
  const selectedTags = shuffledTags.slice(0, 3).join(' ');

  return `${base}\n\n#lovablepartner ${selectedTags}`;
}

module.exports = {
  CAPTIONS: BASE_CAPTIONS,
  FIRST_COMMENTS,
  getRandomCaption,
  getRandomComment,
  getUniqueCaption,
};
