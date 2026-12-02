import { curriculumSchema, type Exercise, type Lesson } from '../domain/schemas'
import { reviewExamples } from './reviewExamples'

const vocabulary = [
  { id: 'pershendetje', albanian: 'Përshëndetje', english: 'Hello' },
  { id: 'faleminderit', albanian: 'Faleminderit', english: 'Thank you' },
  { id: 'mireupafshim', albanian: 'Mirupafshim', english: 'Goodbye' },
  { id: 'po', albanian: 'Po', english: 'Yes' },
  { id: 'jo', albanian: 'Jo', english: 'No' },
  { id: 'canta', albanian: 'çantë', english: 'bag' },
  { id: 'buke', albanian: 'bukë', english: 'bread' },
  { id: 'shtepi', albanian: 'shtëpi', english: 'house' },
  { id: 'shqip', albanian: 'shqip', english: 'Albanian (language)' },
  { id: 'miremengjes', albanian: 'Mirëmëngjes', english: 'Good morning' },
  { id: 'miredita', albanian: 'Mirëdita', english: 'Good day' },
  { id: 'mirembrema', albanian: 'Mirëmbrëma', english: 'Good evening' },
  { id: 'si-je', albanian: 'Si je?', english: 'How are you? (informal singular)' },
  { id: 'mire', albanian: 'Mirë', english: 'Well / fine' },
  { id: 'po-ti', albanian: 'Po ti?', english: 'And you? (informal singular)' },
  { id: 'si-quhesh', albanian: 'Si quhesh?', english: 'What is your name? (informal singular)' },
  { id: 'une-quhem', albanian: 'Unë quhem…', english: 'My name is…' },
  { id: 'une-jam', albanian: 'Unë jam…', english: 'I am…' },
  { id: 'nga', albanian: 'nga', english: 'from' },
  { id: 'te-lutem', albanian: 'Të lutem', english: 'Please (informal singular)' },
  { id: 'ju-lutem', albanian: 'Ju lutem', english: 'Please (polite or plural)' },
  { id: 'me-falni', albanian: 'Më falni', english: 'Excuse me / sorry (polite or plural)' },
  { id: 'nuk-kuptoj', albanian: 'Nuk kuptoj', english: 'I don’t understand' },
  { id: 'flisni-anglisht', albanian: 'A flisni anglisht?', english: 'Do you speak English? (polite or plural)' },
  { id: 'me-ngadale', albanian: 'Më ngadalë', english: 'More slowly' },
] as const

function choice(id: string, prompt: string, vocabularyIds: string[], grammar: string,
  options: string[], correctIndices: number[], explanation?: string): Exercise {
  return { id, kind: 'multiple-choice', prompt, vocabularyIds, grammarConcepts: [grammar],
    options, correctIndices, explanation }
}

function typed(id: string, kind: 'english-to-albanian' | 'albanian-to-english' | 'fill-in-the-blank',
  prompt: string, vocabularyIds: string[], grammar: string, acceptedAnswers: string[],
  details: { hint?: string; explanation?: string; acceptMissingMarks?: boolean } = {}): Exercise {
  return { id, kind, prompt, vocabularyIds, grammarConcepts: [grammar], acceptedAnswers,
    answerLanguage: kind === 'albanian-to-english' ? 'en' : 'sq',
    hint: details.hint, explanation: details.explanation,
    normalization: { diacritics: details.acceptMissingMarks ? 'accept-with-feedback' : 'strict' } }
}

function order(id: string, prompt: string, vocabularyIds: string[], grammar: string,
  tiles: string[], ...acceptedOrders: string[][]): Exercise {
  return { id, kind: 'word-arrangement', prompt, vocabularyIds, grammarConcepts: [grammar], tiles, acceptedOrders }
}

const lessons: Lesson[] = [
  {
    id: 'alphabet-basics',
    title: 'Alphabet basics',
    objectives: ['Recognize ë and ç as Albanian letters.', 'Identify sh as a letter written with two characters.'],
    vocabularyIds: ['canta', 'buke', 'shtepi', 'shqip'],
    examples: [
      { albanian: 'çantë', english: 'bag', context: 'Notice ç at the beginning and ë at the end.' },
      { albanian: 'shtëpi', english: 'house', context: 'In the Albanian alphabet, sh counts as one letter.' },
    ],
    exercises: [
      choice('alphabet-count', 'How many letters are in the Albanian alphabet?', ['shqip'], 'alphabet', ['26', '30', '36'], [2],
        'The alphabet includes letters written with two characters, such as sh.'),
      choice('alphabet-cedilla', 'Which letter starts “çantë”?', ['canta'], 'diacritics', ['C', 'Ç', 'Sh'], [1]),
      choice('alphabet-digraph', 'Which two-character letter starts “shtëpi”?', ['shtepi'], 'digraphs', ['Th', 'Sh', 'Zh'], [1]),
      typed('alphabet-bread', 'english-to-albanian', 'Write the Albanian word for “bread”.', ['buke'], 'diacritics', ['bukë'],
        { hint: 'The word ends with ë.' }),
      typed('alphabet-bag', 'albanian-to-english', 'Translate “çantë” into English.', ['canta'], 'diacritics', ['bag', 'a bag']),
      typed('alphabet-house', 'fill-in-the-blank', 'Complete the word for “house”: sht___pi', ['shtepi'], 'diacritics', ['ë']),
      choice('alphabet-language', 'Which word names the Albanian language here?', ['shqip'], 'digraphs', ['bukë', 'shqip', 'shtëpi'], [1]),
      typed('alphabet-spell-bag', 'english-to-albanian', 'Write “bag” in Albanian with both marked letters.', ['canta'], 'diacritics', ['çantë']),
    ],
  },
  {
    id: 'greetings',
    title: 'Greetings & essentials',
    objectives: ['Say hello, say goodbye, and thank someone.', 'Choose a greeting that fits the time of day.'],
    vocabularyIds: ['pershendetje', 'faleminderit', 'mireupafshim', 'po', 'jo', 'miremengjes', 'miredita', 'mirembrema'],
    examples: [
      { albanian: 'Përshëndetje!', english: 'Hello!', context: 'A general greeting.' },
      { albanian: 'Mirëmëngjes!', english: 'Good morning!', context: 'Use this when greeting someone in the morning.' },
      { albanian: 'Faleminderit! Mirupafshim!', english: 'Thank you! Goodbye!', context: 'A simple way to thank someone as you leave.' },
    ],
    exercises: [
      choice('greetings-hello', 'What does “Përshëndetje” mean?', ['pershendetje'], 'greetings', ['Goodbye', 'Hello', 'Thank you'], [1]),
      choice('greetings-thanks', 'How do you say “Thank you”?', ['faleminderit'], 'politeness',
        ['Faleminderit', 'Mirupafshim', 'Përshëndetje'], [0]),
      typed('greetings-write-hello', 'english-to-albanian', 'Write the general greeting “Hello”.', ['pershendetje'], 'diacritics',
        ['Përshëndetje'], { hint: 'The word has two ë letters.', acceptMissingMarks: true }),
      typed('greetings-leaving', 'albanian-to-english', 'Translate “Mirupafshim”.', ['mireupafshim'], 'farewells', ['Goodbye', 'Bye']),
      choice('greetings-morning', 'You arrive at 8 a.m. Which time-specific greeting fits?', ['miremengjes'], 'time-of-day',
        ['Mirëdita', 'Mirëmëngjes', 'Mirëmbrëma'], [1]),
      typed('greetings-evening', 'fill-in-the-blank', 'Complete “good evening”: Mirë___', ['mirembrema'], 'time-of-day', ['mbrëma']),
      typed('greetings-daytime', 'albanian-to-english', 'Translate “Mirëdita”.', ['miredita'], 'time-of-day', ['Good day', 'Good afternoon']),
      choice('greetings-yes-no', 'Which pair means “Yes / No”, in that order?', ['po', 'jo'], 'yes-no',
        ['Jo / Po', 'Po / Jo', 'Po / Po'], [1]),
    ],
  },
  {
    id: 'how-are-you',
    title: 'How are you?',
    objectives: ['Ask a friend how they are.', 'Say you are well and return the question.'],
    vocabularyIds: ['si-je', 'mire', 'po-ti', 'faleminderit', 'pershendetje'],
    examples: [
      { albanian: 'Përshëndetje! Si je?', english: 'Hello! How are you?', context: 'Addressing one person informally.' },
      { albanian: 'Mirë, faleminderit. Po ti?', english: 'Fine, thanks. And you?' },
    ],
    exercises: [
      choice('wellbeing-question', 'Which question asks how a friend is?', ['si-je'], 'informal-singular', ['Po ti?', 'Si je?', 'Mirë?'], [1]),
      typed('wellbeing-fine', 'albanian-to-english', 'Translate the reply “Mirë”.', ['mire'], 'short-replies', ['Fine', 'Well', 'Good']),
      typed('wellbeing-return', 'english-to-albanian', 'Ask a friend “And you?”', ['po-ti'], 'informal-singular', ['Po ti?']),
      typed('wellbeing-blank', 'fill-in-the-blank', 'Complete “How are you?”: Si ___?', ['si-je'], 'present-be', ['je'],
        { explanation: 'Je is the informal singular form of “are” in this question.' }),
      order('wellbeing-arrange', 'Arrange “Fine, thanks. And you?”', ['mire', 'faleminderit', 'po-ti'], 'short-replies',
        ['ti?', 'Mirë,', 'Po', 'faleminderit.'], ['Mirë,', 'faleminderit.', 'Po', 'ti?']),
      choice('wellbeing-register', 'Who are you addressing when you say “Si je?” here?', ['si-je'], 'informal-singular',
        ['Several people', 'One friend', 'Yourself'], [1]),
      typed('wellbeing-hello', 'albanian-to-english', 'Translate “Përshëndetje! Si je?”', ['pershendetje', 'si-je'], 'greetings',
        ['Hello! How are you?', 'Hi! How are you?']),
      typed('wellbeing-reply', 'english-to-albanian', 'Write “Fine, thanks.”', ['mire', 'faleminderit'], 'short-replies',
        ['Mirë, faleminderit.'], { acceptMissingMarks: true }),
    ],
  },
  {
    id: 'introductions',
    title: 'Introduce yourself',
    objectives: ['Ask one person their name informally.', 'Give your name and say where you are from.'],
    vocabularyIds: ['si-quhesh', 'une-quhem', 'une-jam', 'nga'],
    examples: [
      { albanian: 'Si quhesh? Unë quhem Ana.', english: 'What is your name? My name is Ana.' },
      { albanian: 'Unë jam nga Tirana.', english: 'I am from Tirana.' },
    ],
    exercises: [
      choice('intro-ask-name', 'Which question asks a friend their name?', ['si-quhesh'], 'names',
        ['Si je?', 'Si quhesh?', 'Po ti?'], [1]),
      typed('intro-my-name', 'english-to-albanian', 'Write “My name is Ana.”', ['une-quhem'], 'subject-pronouns',
        ['Unë quhem Ana.', 'Quhem Ana.'], { hint: 'Start with (Unë) quhem.', explanation: 'The subject pronoun unë can be omitted when the verb makes it clear.' }),
      typed('intro-origin', 'albanian-to-english', 'Translate “Unë jam nga Tirana.”', ['une-jam', 'nga'], 'origin',
        ['I am from Tirana.', "I'm from Tirana."]),
      typed('intro-blank', 'fill-in-the-blank', 'Complete “I am from Tirana”: Unë jam ___ Tirana.', ['une-jam', 'nga'], 'origin', ['nga']),
      order('intro-arrange', 'Arrange “I am from Tirana.”', ['une-jam', 'nga'], 'origin',
        ['nga', 'Tirana.', 'jam', 'Unë'], ['Unë', 'jam', 'nga', 'Tirana.']),
      typed('intro-translate-question', 'albanian-to-english', 'Translate “Si quhesh?”', ['si-quhesh'], 'names',
        ['What is your name?', "What's your name?", 'What are you called?']),
      choice('intro-answer-name', 'Which reply gives your name?', ['si-quhesh', 'une-quhem', 'une-jam', 'nga'], 'names',
        ['Unë jam nga Tirana.', 'Si quhesh?', 'Unë quhem Ana.'], [2]),
      typed('intro-translate-origin', 'english-to-albanian', 'Write “I am from Tirana.”', ['une-jam', 'nga'], 'origin',
        ['Unë jam nga Tirana.', 'Jam nga Tirana.']),
    ],
  },
  {
    id: 'polite-expressions',
    title: 'Polite essentials',
    objectives: ['Choose a polite expression for a stranger or a friend.', 'Ask for help when you don’t understand.'],
    vocabularyIds: ['te-lutem', 'ju-lutem', 'me-falni', 'nuk-kuptoj', 'flisni-anglisht', 'me-ngadale', 'faleminderit'],
    examples: [
      { albanian: 'Më falni. A flisni anglisht?', english: 'Excuse me. Do you speak English?', context: 'Addressing a stranger politely.' },
      { albanian: 'Nuk kuptoj. Më ngadalë, ju lutem.', english: 'I don’t understand. More slowly, please.' },
    ],
    exercises: [
      choice('polite-stranger', 'Which expression means “please” when speaking politely to a stranger?', ['te-lutem', 'ju-lutem'], 'polite-address',
        ['Ju lutem', 'Faleminderit', 'Të lutem'], [0]),
      typed('polite-excuse', 'albanian-to-english', 'Translate “Më falni”.', ['me-falni'], 'polite-address',
        ['Excuse me', 'Sorry', 'I’m sorry']),
      typed('polite-not-understand', 'english-to-albanian', 'Write “I don’t understand.”', ['nuk-kuptoj'], 'negation',
        ['Nuk kuptoj.', 'Unë nuk kuptoj.'], { explanation: 'Put nuk before the verb to make this statement negative.' }),
      typed('polite-blank', 'fill-in-the-blank', 'Ask politely if someone speaks English: A ___ anglisht?', ['flisni-anglisht'], 'yes-no-questions',
        ['flisni'], { explanation: 'A can introduce a yes-or-no question.' }),
      order('polite-arrange', 'Arrange “More slowly, please” when addressing a stranger.', ['me-ngadale', 'ju-lutem'], 'polite-address',
        ['ngadalë', 'lutem', 'Më', 'ju'], ['Më', 'ngadalë', 'ju', 'lutem']),
      choice('polite-friend', 'Which form of “please” addresses one friend informally?', ['te-lutem', 'ju-lutem'], 'informal-singular',
        ['Më falni', 'Ju lutem', 'Të lutem'], [2]),
      typed('polite-thank-you', 'english-to-albanian', 'Write “Thank you.”', ['faleminderit'], 'politeness', ['Faleminderit']),
      typed('polite-slowly', 'albanian-to-english', 'Translate “Më ngadalë, ju lutem”.', ['me-ngadale', 'ju-lutem'], 'polite-address',
        ['More slowly, please', 'Slower, please', 'Please speak more slowly']),
    ],
  },
  {
    id: 'first-conversations',
    title: 'First conversations',
    objectives: ['Open and close a short exchange.', 'Give your name or ask for help as the conversation changes.'],
    vocabularyIds: ['pershendetje', 'si-quhesh', 'une-quhem', 'si-je', 'mire', 'faleminderit', 'mireupafshim',
      'miremengjes', 'flisni-anglisht', 'me-falni', 'po', 'jo'],
    examples: [
      { albanian: 'Përshëndetje! Si quhesh? — Unë quhem Ana.', english: 'Hello! What is your name? — My name is Ana.' },
      { albanian: 'Më falni. A flisni anglisht? — Po.', english: 'Excuse me. Do you speak English? — Yes.' },
    ],
    exercises: [
      typed('conversation-hello', 'english-to-albanian', 'Write “Good morning”.', ['miremengjes'], 'time-of-day', ['Mirëmëngjes'],
        { acceptMissingMarks: true }),
      typed('conversation-name', 'fill-in-the-blank', 'Complete “My name is Ana”: Unë ___ Ana.', ['une-quhem'], 'names', ['quhem']),
      choice('conversation-help', 'What does “A flisni anglisht?” ask?', ['flisni-anglisht'], 'yes-no-questions',
        ['Do you speak English?', 'What is your name?', 'How are you?'], [0]),
      typed('conversation-excuse', 'albanian-to-english', 'Translate “Më falni”.', ['me-falni'], 'polite-address', ['Excuse me', 'Sorry']),
      {
        id: 'conversation-meet-arta', kind: 'conversation', prompt: 'Meet Arta in the morning. Choose how to open the exchange.',
        vocabularyIds: ['pershendetje', 'miremengjes', 'si-quhesh', 'une-quhem', 'si-je', 'mire', 'faleminderit', 'mireupafshim'],
        grammarConcepts: ['greetings', 'names', 'short-replies'],
        hint: 'You can open with a general greeting or a morning greeting.',
        start: 'opening',
        nodes: [
          { id: 'opening', line: 'Arta: Mirëmëngjes!', choices: [
            { id: 'say-good-morning', text: 'Mirëmëngjes!', correct: true, next: 'name' },
            { id: 'say-hello', text: 'Përshëndetje!', correct: true, next: 'wellbeing' },
            { id: 'say-goodbye', text: 'Mirupafshim!', correct: false, next: 'name', feedback: 'Mirupafshim closes an exchange. Try a greeting.' },
          ] },
          { id: 'name', line: 'Arta: Si quhesh?', choices: [
            { id: 'give-name', text: 'Unë quhem Ana.', correct: true, next: 'closing' },
            { id: 'say-fine', text: 'Mirë, faleminderit.', correct: false, next: 'closing', feedback: 'Arta asked for your name.' },
          ] },
          { id: 'wellbeing', line: 'Arta: Si je?', choices: [
            { id: 'say-fine', text: 'Mirë, faleminderit.', correct: true, next: 'closing' },
            { id: 'give-name', text: 'Unë quhem Ana.', correct: false, next: 'closing', feedback: 'Arta asked how you are.' },
          ] },
          { id: 'closing', line: 'Arta: Mirupafshim!', choices: [
            { id: 'return-goodbye', text: 'Mirupafshim!', correct: true, next: null },
            { id: 'return-morning', text: 'Mirëmëngjes!', correct: false, next: null },
          ] },
        ],
      },
      order('conversation-arrange', 'Arrange “Do you speak English?”', ['flisni-anglisht'], 'yes-no-questions',
        ['anglisht?', 'A', 'flisni'], ['A', 'flisni', 'anglisht?']),
      choice('conversation-yes', 'How do you answer “Yes” to “A flisni anglisht?”', ['flisni-anglisht', 'po', 'jo'], 'yes-no',
        ['Jo', 'Po', 'Mirupafshim'], [1]),
      typed('conversation-farewell', 'english-to-albanian', 'Write “Goodbye”.', ['mireupafshim'], 'farewells', ['Mirupafshim']),
    ],
  },
]

export const curriculum = curriculumSchema.parse({
  version: 3,
  status: 'draft',
  vocabulary: vocabulary.map((word) => ({ ...word, sentence: reviewExamples[word.id] })),
  units: [{ id: 'first-words', level: 'A1', title: 'First words', lessons }],
})
