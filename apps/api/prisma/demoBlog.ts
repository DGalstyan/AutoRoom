import path from 'node:path';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

/**
 * Test blog articles, for previewing `/blog`. Run by hand only — deliberately not part of
 * `seed.ts`, which runs on every production start and would republish them.
 *
 *   Add:     npm run demo:blog
 *   Remove:  npm run demo:blog -- --remove
 *
 * Every article says it is a test, and its URL starts with `test-article-` (that prefix is what
 * `--remove` deletes). Existing articles are never changed. Covers reuse car photos already in the
 * database; with no cars, the articles have no cover.
 */
const PREFIX = 'test-article-';

type Text = { hy: string; ru: string; en: string };

const t = (hy: string, ru: string, en: string): Text => ({ hy, ru, en });

const CATEGORIES = {
  import: t('Ներմուծում', 'Импорт', 'Import'),
  customs: t('Մաքսազերծում', 'Растаможка', 'Customs'),
  logistics: t('Լոգիստիկա', 'Логистика', 'Logistics'),
  care: t('Խնամք', 'Уход', 'Care'),
};

const TOPICS: { title: Text; category: keyof typeof CATEGORIES }[] = [
  {
    category: 'import',
    title: t(
      'Ինչպես ընտրել մեքենա ԱՄՆ-ի աճուրդներից',
      'Как выбрать автомобиль на аукционах США',
      'How to choose a car at US auctions',
    ),
  },
  {
    category: 'import',
    title: t(
      'Չինական էլեկտրամոբիլներ․ ինչին ուշադրություն դարձնել',
      'Китайские электромобили: на что обратить внимание',
      'Chinese electric cars: what to look for',
    ),
  },
  {
    category: 'customs',
    title: t(
      'Մաքսազերծման քայլերը պարզ լեզվով',
      'Этапы растаможки простыми словами',
      'Customs clearance steps in plain words',
    ),
  },
  {
    category: 'logistics',
    title: t(
      'Մեքենայի ճանապարհը նավահանգստից Երևան',
      'Путь автомобиля из порта в Ереван',
      'A car’s journey from the port to Yerevan',
    ),
  },
  {
    category: 'care',
    title: t(
      'Ներմուծված մեքենայի առաջին սպասարկումը',
      'Первое обслуживание ввезённого автомобиля',
      'The first service of an imported car',
    ),
  },
  {
    category: 'import',
    title: t(
      'Ինչ ստուգել մեքենայի պատմության մեջ',
      'Что проверить в истории автомобиля',
      'What to check in a car’s history',
    ),
  },
  {
    category: 'logistics',
    title: t(
      'Բեռնափոխադրման ժամկետները և հետևումը',
      'Сроки перевозки и отслеживание',
      'Shipping times and tracking',
    ),
  },
  {
    category: 'care',
    title: t(
      'Մարտկոցի խնամքը ձմռանը',
      'Уход за аккумулятором зимой',
      'Looking after the battery in winter',
    ),
  },
  {
    category: 'customs',
    title: t(
      'Որ փաստաթղթերն են անհրաժեշտ',
      'Какие документы понадобятся',
      'Which documents you will need',
    ),
  },
];

const NOTICE = t(
  'Սա փորձնական հոդված է՝ կայքի բլոգի էջը ստուգելու համար։ Տեքստը իրական խորհուրդ կամ առաջարկ չէ։',
  'Это тестовая статья для проверки страницы блога. Текст не является реальной рекомендацией или предложением.',
  'This is a test article for checking the blog page. The text is not real advice or an offer.',
);

const FILLER = t(
  'Այստեղ կլինի հոդվածի հիմնական տեքստը։ Պարբերությունը բավական երկար է, որպեսզի երևա, թե ինչպես է էջը ցուցադրում մի քանի տող, տողադարձերն ու բաժինների միջև հեռավորությունը։ Իրական բովանդակությունը կավելացվի ադմին վահանակից։',
  'Здесь будет основной текст статьи. Абзац достаточно длинный, чтобы было видно, как страница показывает несколько строк, переносы и расстояние между разделами. Настоящий текст добавляется из админ-панели.',
  'The main text of the article goes here. The paragraph is long enough to show how the page lays out several lines, wraps them and spaces the sections apart. Real content is added from the admin panel.',
);

const HEADINGS: Text[] = [
  t('Ներածություն', 'Введение', 'Introduction'),
  t('Ինչից սկսել', 'С чего начать', 'Where to start'),
  t('Ինչ հաշվի առնել', 'Что учесть', 'What to consider'),
  t('Հաճախ հանդիպող հարցեր', 'Частые вопросы', 'Common questions'),
  t('Եզրակացություն', 'Заключение', 'Conclusion'),
];

function body(language: keyof Text) {
  return HEADINGS.map((heading, index) => {
    const paragraphs = index === 0 ? [NOTICE[language]] : [FILLER[language], FILLER[language]];
    return [`## ${heading[language]}`, ...paragraphs].join('\n\n');
  }).join('\n\n');
}

async function main() {
  if (process.argv.includes('--remove')) {
    const { count } = await prisma.blogPost.deleteMany({ where: { slug: { startsWith: PREFIX } } });
    console.log(`Removed ${count} test article(s).`);
    return;
  }

  const photos = await prisma.carImage.findMany({
    where: { album: 'EXTERIOR' },
    distinct: ['carId'],
    orderBy: [{ carId: 'asc' }, { position: 'asc' }],
    take: TOPICS.length,
    select: { url: true },
  });

  let added = 0;
  for (const [index, topic] of TOPICS.entries()) {
    const slug = `${PREFIX}${index + 1}`;
    if (await prisma.blogPost.findUnique({ where: { slug } })) continue;
    await prisma.blogPost.create({
      data: {
        slug,
        title: topic.title,
        excerpt: NOTICE,
        body: { hy: body('hy'), ru: body('ru'), en: body('en') },
        category: CATEGORIES[topic.category],
        authorName: 'AutoRoom (test)',
        coverUrl: photos[index % photos.length]?.url ?? null,
        // One a day going back, so the first topic is the newest (the featured card).
        publishedAt: new Date(Date.now() - index * 24 * 60 * 60 * 1000),
      },
    });
    added += 1;
  }
  console.log(`Added ${added} test article(s).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
