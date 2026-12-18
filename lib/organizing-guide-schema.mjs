import { safeJsonLd } from './metro-guide.mjs';

/** Structured data uses the same source and anchors as the visible guide. */
export function organizingGuideSchema(guide, origin, options = {}) {
  const locale = options.locale || 'zh-Hant';
  const isEn = locale === 'en';
  const isZhHans = locale === 'zh-Hans';
  const rootByLocale = {
    'zh-Hant': `${origin}/zh-tw/guides`,
    'zh-Hans': `${origin}/zh-cn/guides`,
    en: `${origin}/en/guides`,
    ja: `${origin}/ja/guides`,
    ko: `${origin}/ko/guides`,
  };
  const sectionByLocale = {
    'zh-Hant': '收藏整理指南',
    'zh-Hans': '收藏整理指南',
    en: 'Guides',
    ja: 'スポット保存・整理ガイド',
    ko: '장소 저장·정리 가이드',
  };
  const authorByLocale = {
    'zh-Hant': 'Jhin（Savvy 編輯部）',
    'zh-Hans': 'Jhin（Savvy 编辑部）',
    en: 'Jhin (Savvy Editorial)',
    ja: 'Jhin（Savvy 編集部）',
    ko: 'Jhin (Savvy 에디토리얼)',
  };
  const root = rootByLocale[locale] || `${origin}/zh-tw/guides`;
  const url = `${root}/${guide.slug}`;
  const title = isEn ? guide.title.replace(/\s*\|\s*Savvy$/, '') : guide.title.replace(/[｜|]\s*Savvy$/, '');
  const inLanguage = locale;
  const sectionLabel = sectionByLocale[locale] || '收藏整理指南';
  const publisher = {
    '@type': 'Organization',
    '@id': `${origin}/#organization`,
    name: 'Savvy',
    url: origin,
    logo: { '@type': 'ImageObject', url: `${origin}/icon.png` },
  };
  const author = {
    '@type': 'Person',
    '@id': `${origin}/about#editor-jhin`,
    name: authorByLocale[locale] || (isZhHans ? 'Jhin（Savvy 编辑部）' : 'Jhin（Savvy 編輯部）'),
    url: `${origin}/about`,
    sameAs: [
      'https://www.threads.com/@savvysave_',
      'https://github.com/jh1nresh/SAV-E-landing',
    ],
  };
  const figureSrc = guide.sections
    ?.flatMap((section) => section.blocks || [])
    .find((block) => block.type === 'figure' && block.src)?.src;
  const articleImage = guide.image
    ? (guide.image.startsWith('http') ? guide.image : `${origin}${guide.image}`)
    : figureSrc
      ? (figureSrc.startsWith('http') ? figureSrc : `${origin}${figureSrc}`)
      : `${origin}/assets/savvy-share-monochrome.png`;
  const resolvedPublishedAt = guide.publishedAt || (isEn ? guide.updatedAt : undefined);
  const common = {
    name: title,
    description: guide.description,
    url,
    inLanguage,
    ...(resolvedPublishedAt ? { datePublished: resolvedPublishedAt } : {}),
    dateModified: guide.updatedAt,
  };
  const sections = guide.sections.flatMap((section, sectionIndex) => {
    const steps = section.blocks.flatMap((block, blockIndex) => block.type === 'steps'
      ? (block.items || []).map((text, itemIndex) => ({
          '@type': 'HowToStep', text,
          url: `${url}#instruction-${sectionIndex}-${blockIndex}-${itemIndex}`,
        }))
      : []);
    return steps.length ? [{ '@type': 'HowToSection', name: section.heading, itemListElement: steps }] : [];
  });
  const questions = guide.sections.flatMap(section => section.blocks.flatMap((block, index) => {
    if (block.type !== 'question' || !block.text) return [];
    const paragraphs = [];
    for (const next of section.blocks.slice(index + 1)) {
      if (next.type !== 'paragraph') break;
      if (next.text) paragraphs.push(next.text);
    }
    return paragraphs.length ? [{
      '@type': 'Question', name: block.text,
      acceptedAnswer: { '@type': 'Answer', text: paragraphs.join('\n\n') },
    }] : [];
  }));
  const datasetNode = guide.dataset
    ? {
        '@type': 'Dataset',
        '@id': `${url}#dataset`,
        name: guide.dataset.name || title,
        description: guide.dataset.description || guide.description,
        url: guide.dataset.url || url,
        inLanguage,
        ...(guide.dataset.version ? { version: guide.dataset.version } : {}),
        ...(guide.dataset.datePublished || resolvedPublishedAt
          ? { datePublished: guide.dataset.datePublished || resolvedPublishedAt }
          : {}),
        dateModified: guide.dataset.dateModified || guide.updatedAt,
        isAccessibleForFree: true,
        creator: publisher,
        publisher,
        ...(guide.dataset.spatialCoverage ? { spatialCoverage: guide.dataset.spatialCoverage } : {}),
        ...(guide.dataset.temporalCoverage ? { temporalCoverage: guide.dataset.temporalCoverage } : {}),
        ...(guide.dataset.measurementTechnique
          ? { measurementTechnique: guide.dataset.measurementTechnique }
          : {}),
        ...(Array.isArray(guide.dataset.variableMeasured) && guide.dataset.variableMeasured.length
          ? { variableMeasured: guide.dataset.variableMeasured }
          : {}),
        ...(Array.isArray(guide.dataset.distribution) && guide.dataset.distribution.length
          ? {
              distribution: guide.dataset.distribution.map((item) => ({
                '@type': 'DataDownload',
                name: item.name,
                encodingFormat: item.encodingFormat,
                contentUrl: item.contentUrl.startsWith('http')
                  ? item.contentUrl
                  : `${origin}${item.contentUrl}`,
              })),
            }
          : {}),
      }
    : null;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article', '@id': `${url}#article`, ...common,
        headline: title,
        image: [articleImage],
        mainEntityOfPage: url,
        author,
        publisher,
        ...(datasetNode ? { about: { '@id': datasetNode['@id'] } } : {}),
      },
      {
        '@type': 'BreadcrumbList', '@id': `${url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Savvy', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: sectionLabel, item: root },
          { '@type': 'ListItem', position: 3, name: title, item: url },
        ],
      },
      ...(datasetNode ? [datasetNode] : []),
      ...(sections.length ? [{ '@type': 'HowTo', '@id': `${url}#howto`, ...common, step: sections }] : []),
      ...(questions.length ? [{ '@type': 'FAQPage', '@id': `${url}#faq`, url, inLanguage, mainEntity: questions }] : []),
    ],
  };
}

export const serializeGuideSchema = value => safeJsonLd(value);
