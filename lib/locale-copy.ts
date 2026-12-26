import { SUPPORTED_LANGUAGES, type LocaleCode } from "@/lib/types"

export interface LocaleCopy {
  title: string
  tagline: string
  intro: string
  writing: string
  readMore: string
  noPosts: string
  prev: string
  next: string
}

/**
 * Homepage copy for each translated locale. Machine-quality translations of the English
 * homepage: a native speaker should review before this is treated as final.
 */
export const LOCALE_COPY: Record<Exclude<LocaleCode, "en">, LocaleCopy> = {
  "es-ES": {
    title: "Siamak Salman",
    tagline: "CTO fraccional · Liderazgo técnico · Escritor",
    intro:
      "Ofrezco liderazgo tecnológico estratégico para empresas en crecimiento. Convierte tu visión en realidad con orientación técnica experimentada. También escribo sobre tecnología, equipos y las ideas detrás de construir cosas que importan.",
    writing: "Artículos recientes",
    readMore: "Leer más",
    noPosts: "Aún no hay artículos publicados.",
    prev: "Anterior",
    next: "Siguiente",
  },
  "fr-FR": {
    title: "Siamak Salman",
    tagline: "CTO à temps partagé · Leadership technique · Auteur",
    intro:
      "J'accompagne les entreprises en croissance avec un leadership technologique stratégique. Transformez votre vision en réalité grâce à un conseil technique expérimenté. J'écris aussi sur la technologie, les équipes et les idées derrière la création de ce qui compte.",
    writing: "Derniers articles",
    readMore: "Lire la suite",
    noPosts: "Aucun article publié pour le moment.",
    prev: "Précédent",
    next: "Suivant",
  },
  "de-DE": {
    title: "Siamak Salman",
    tagline: "Fractional CTO · Technische Führung · Autor",
    intro:
      "Ich biete strategische Technologieführung für wachsende Unternehmen. Machen Sie Ihre Vision mit erfahrener technischer Beratung zur Realität. Außerdem schreibe ich über Technologie, Teams und die Ideen hinter Dingen, die etwas bewirken.",
    writing: "Neueste Artikel",
    readMore: "Weiterlesen",
    noPosts: "Noch keine Artikel veröffentlicht.",
    prev: "Zurück",
    next: "Weiter",
  },
  "it-IT": {
    title: "Siamak Salman",
    tagline: "CTO frazionale · Leadership tecnica · Autore",
    intro:
      "Offro una leadership tecnologica strategica per aziende in crescita. Trasforma la tua visione in realtà con una guida tecnica esperta. Scrivo anche di tecnologia, team e delle idee alla base della costruzione di ciò che conta.",
    writing: "Ultimi articoli",
    readMore: "Continua a leggere",
    noPosts: "Nessun articolo pubblicato per ora.",
    prev: "Precedente",
    next: "Successivo",
  },
  "pt-BR": {
    title: "Siamak Salman",
    tagline: "CTO fracionado · Liderança técnica · Escritor",
    intro:
      "Ofereço liderança estratégica em tecnologia para empresas em crescimento. Transforme sua visão em realidade com orientação técnica experiente. Também escrevo sobre tecnologia, equipes e as ideias por trás da construção de coisas que importam.",
    writing: "Artigos recentes",
    readMore: "Ler mais",
    noPosts: "Ainda não há artigos publicados.",
    prev: "Anterior",
    next: "Próxima",
  },
  "ar-SA": {
    title: "Siamak Salman",
    tagline: "مدير تقني بدوام جزئي · قيادة تقنية · كاتب",
    intro:
      "أقدّم قيادة تقنية استراتيجية للشركات النامية. حوّل رؤيتك إلى واقع بإرشاد تقني من ذوي الخبرة. وأكتب أيضًا عن التقنية والفرق والأفكار وراء بناء ما يهم.",
    writing: "أحدث المقالات",
    readMore: "اقرأ المزيد",
    noPosts: "لا توجد مقالات منشورة بعد.",
    prev: "السابق",
    next: "التالي",
  },
  "zh-CN": {
    title: "Siamak Salman",
    tagline: "兼职 CTO · 技术领导力 · 作者",
    intro:
      "为成长中的企业提供战略性技术领导。借助经验丰富的技术指导，将你的愿景变为现实。我也撰写关于技术、团队，以及打造有意义事物背后理念的文章。",
    writing: "最新文章",
    readMore: "阅读全文",
    noPosts: "暂无已发布的文章。",
    prev: "上一页",
    next: "下一页",
  },
  "ja-JP": {
    title: "Siamak Salman",
    tagline: "フラクショナル CTO · テクニカルリーダーシップ · ライター",
    intro:
      "成長企業のために、戦略的なテクノロジーリーダーシップを提供します。経験に基づく技術的な助言で、あなたのビジョンを形にします。テクノロジー、チーム、そして価値あるものづくりの背景にある考え方についても執筆しています。",
    writing: "最新の記事",
    readMore: "続きを読む",
    noPosts: "公開されている記事はまだありません。",
    prev: "前へ",
    next: "次へ",
  },
  "ko-KR": {
    title: "Siamak Salman",
    tagline: "프랙셔널 CTO · 기술 리더십 · 작가",
    intro:
      "성장하는 기업을 위한 전략적 기술 리더십을 제공합니다. 풍부한 경험에 기반한 기술 자문으로 당신의 비전을 현실로 만드세요. 기술, 팀, 그리고 의미 있는 것을 만드는 데 담긴 아이디어에 대해서도 글을 씁니다.",
    writing: "최신 글",
    readMore: "더 읽기",
    noPosts: "아직 게시된 글이 없습니다.",
    prev: "이전",
    next: "다음",
  },
}

/** hreflang map shared by the English homepage and every locale homepage (relative; metadataBase resolves). */
export function buildHomeAlternateLanguages(): Record<string, string> {
  return {
    "x-default": "/",
    en: "/",
    ...Object.fromEntries(SUPPORTED_LANGUAGES.filter((l) => l.locale !== "en").map((l) => [l.locale, `/${l.locale}`])),
  }
}
