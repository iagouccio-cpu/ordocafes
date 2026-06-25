/**
 * Banco de tópicos SEO para o blog da Ordo Cafés Especiais
 *
 * Cada tópico tem:
 *  - keyword: termo principal (usado no H1, meta description e ao longo do texto)
 *  - title: título do artigo (otimizado para CTR)
 *  - slug: URL amigável
 *  - category: categoria do blog
 *  - context: instruções extras para a IA gerar conteúdo mais preciso
 */

export interface Topic {
  keyword: string;
  title: string;
  slug: string;
  category: string;
  context: string;
}

export const TOPICS: Topic[] = [
  // ── PREPARO ──────────────────────────────────────────────────────────────
  {
    keyword: "como fazer café coado perfeito em casa",
    title: "Como fazer café coado perfeito em casa: o guia completo",
    slug: "cafe-coado-perfeito-em-casa",
    category: "Preparo",
    context: "Explique proporção água/café (1:15), temperatura ideal (93°C), tempo de extração, diferença entre filtro de papel e metal. Mencione o Amber da Ordo como ótimo para este método.",
  },
  {
    keyword: "temperatura ideal da água para café especial",
    title: "Temperatura ideal da água para café especial (e por que importa muito)",
    slug: "temperatura-ideal-agua-cafe-especial",
    category: "Preparo",
    context: "Explique a faixa de 90–96°C, o que acontece com água fervendo (sobre-extração) e fria (sub-extração). Dica de uso de termômetro ou chaleira com temperatura.",
  },
  {
    keyword: "proporção café e água",
    title: "Proporção café e água: quanto usar em cada método de preparo",
    slug: "proporcao-cafe-agua",
    category: "Preparo",
    context: "Cubra ratios para coado (1:15), prensa francesa (1:15), espresso (1:2), cold brew (1:8). Use gramas e medidas práticas.",
  },
  {
    keyword: "como usar aeropress em casa",
    title: "Como usar AeroPress em casa: passo a passo para iniciantes",
    slug: "como-usar-aeropress",
    category: "Preparo",
    context: "Passo a passo do preparo padrão e do método invertido. Proporção, temperatura, tempo de infusão. Por que o Amber fica muito bom no AeroPress.",
  },
  {
    keyword: "v60 como usar",
    title: "V60: como usar e extrair um café especial de verdade em casa",
    slug: "v60-como-usar",
    category: "Preparo",
    context: "Explique o pré-molho (bloom), a técnica de despejo em espiral, o tempo total de 3 minutos. Compare filtro Hario com outras marcas.",
  },
  {
    keyword: "como fazer cold brew em casa",
    title: "Como fazer cold brew em casa: receita simples e resultado incrível",
    slug: "cold-brew-em-casa",
    category: "Preparo",
    context: "Receita de infusão a frio por 12–18h. Proporção concentrada (1:8) vs direta (1:15). Como armazenar e duração na geladeira.",
  },
  {
    keyword: "prensa francesa como usar",
    title: "Prensa francesa: como usar corretamente para um café encorpado",
    slug: "prensa-francesa-como-usar",
    category: "Preparo",
    context: "Passo a passo do preparo na prensa francesa, tempo de 4 minutos, por que não pressionar rápido. Moagem grossa ideal.",
  },
  {
    keyword: "moka pot como usar",
    title: "Moka pot: como usar a cafeteira italiana para um café intenso em casa",
    slug: "moka-pot-como-usar",
    category: "Preparo",
    context: "Instrução de uso, erros comuns (apertar demais o café, fogo alto), limpeza e manutenção.",
  },
  {
    keyword: "filtro de papel vs filtro metálico café",
    title: "Filtro de papel ou filtro metálico? Qual faz o melhor café",
    slug: "filtro-papel-vs-metalico-cafe",
    category: "Preparo",
    context: "Compare textura, óleos no copo, clareza de sabor. Filtro de papel retém óleos e dá xícara mais limpa; metálico deixa mais corpo.",
  },
  {
    keyword: "como fazer café sem coador",
    title: "Como fazer café sem coador: 5 métodos que funcionam em casa",
    slug: "cafe-sem-coador",
    category: "Preparo",
    context: "Métodos: pano, papel toalha, peneira fina, imersão direta (café turco), AeroPress improvisado. Para emergências ou camping.",
  },

  // ── CAFÉ ESPECIAL & QUALIDADE ─────────────────────────────────────────────
  {
    keyword: "o que é café especial",
    title: "O que é café especial? Tudo o que você precisa saber sobre pontuação e qualidade",
    slug: "o-que-e-cafe-especial",
    category: "Origem",
    context: "Explique pontuação SCA (acima de 80 pontos), o que diferencia do commodity, processo de avaliação por Q-Grader. Mencione que o Amber atinge mais de 84 pontos.",
  },
  {
    keyword: "diferença café arábica e robusta",
    title: "Arábica vs Robusta: qual é a diferença e por que importa para a sua xícara",
    slug: "diferenca-arabica-robusta",
    category: "Origem",
    context: "Compare teor de cafeína, acidez, sabor, altitude de cultivo. Cafés especiais são quase sempre arábica.",
  },
  {
    keyword: "altitude café especial qualidade",
    title: "Por que cafés cultivados acima de 1000m têm mais sabor? A ciência da altitude",
    slug: "altitude-cafe-especial",
    category: "Origem",
    context: "Maturação mais lenta, maior concentração de açúcares, acidez mais equilibrada. Relacione com o Amber cultivado na Serra do Caparaó.",
  },
  {
    keyword: "regiões produtoras de café especial no brasil",
    title: "Mapa do café especial brasileiro: as principais regiões produtoras",
    slug: "regioes-cafe-especial-brasil",
    category: "Origem",
    context: "Cubra Sul de Minas, Chapada Diamantina, Mogiana, Cerrado Mineiro, Espírito Santo/Caparaó, Matas de Minas. Perfis de sabor de cada região.",
  },
  {
    keyword: "processo natural lavado honey café",
    title: "Natural, lavado ou honey: qual processo de beneficiamento faz diferença na xícara",
    slug: "processo-natural-lavado-honey",
    category: "Origem",
    context: "Explique cada processo de pós-colheita, como influencia o sabor (frutado no natural, limpo no lavado, meio-termo no honey).",
  },
  {
    keyword: "o que é terroir no café",
    title: "Terroir no café: como o solo, o clima e a altitude moldam o sabor da sua xícara",
    slug: "terroir-cafe",
    category: "Origem",
    context: "Conceito vindo do vinho aplicado ao café. Solo, altitude, temperatura, pluviosidade, variedade. Por que dois grãos da mesma espécie têm sabores diferentes.",
  },
  {
    keyword: "café especial da serra do caparaó",
    title: "Serra do Caparaó: o coração do café especial capixaba e mineiro",
    slug: "cafe-serra-do-caparao",
    category: "Origem",
    context: "História da região, altitude acima de 1000m, produtores, perfil sensorial (chocolate, frutas, caramelo). Conexão com o Amber da Ordo.",
  },
  {
    keyword: "sul de minas café especial",
    title: "Sul de Minas: por que a região produz os cafés especiais mais premiados do Brasil",
    slug: "cafe-sul-de-minas",
    category: "Origem",
    context: "Clima, altitude, tradição centenária, cooperativas. Principais municípios (Três Pontas, Boa Esperança, Carmo de Minas).",
  },

  // ── TORRA ────────────────────────────────────────────────────────────────
  {
    keyword: "diferença torra clara media escura café",
    title: "Torra clara, média ou escura: qual escolher e o que muda no sabor",
    slug: "diferenca-torra-clara-media-escura",
    category: "Torra",
    context: "Explique as reações de Maillard e caramelização, como a temperatura de torra afeta acidez, doçura e amargor. Cafés especiais geralmente têm torra clara ou média.",
  },
  {
    keyword: "por que café especial tem torra clara",
    title: "Por que os melhores cafés especiais têm torra clara (e não escura)",
    slug: "cafe-especial-torra-clara",
    category: "Torra",
    context: "Torra clara preserva os compostos aromáticos de origem. Torra escura mascara defeitos e destrói nuances. Por que isso importa para o Amber.",
  },
  {
    keyword: "data de torra café frescor",
    title: "Data de torra: por que você deve olhar isso antes de comprar café",
    slug: "data-torra-cafe",
    category: "Torra",
    context: "Janela de consumo ideal (7–60 dias após torra), o processo de degaseificação de CO2, por que café recém torrado e café velho têm sabores diferentes.",
  },
  {
    keyword: "torra espresso vs filtro",
    title: "Torra para espresso ou para filtro? Entenda a diferença",
    slug: "torra-espresso-filtro",
    category: "Torra",
    context: "Diferença de extração entre os dois métodos e como a torra é adaptada. Usar torra de filtro no espresso e vice-versa.",
  },

  // ── MOAGEM ────────────────────────────────────────────────────────────────
  {
    keyword: "granulometria café cada método",
    title: "Granulometria do café: qual moagem usar em cada método de preparo",
    slug: "granulometria-cafe-metodos",
    category: "Moagem",
    context: "Tabela prática: espresso (fina), coado/V60 (média), prensa francesa/cold brew (grossa). O que acontece com moagem errada (sub/sobre-extração).",
  },
  {
    keyword: "moedor de café qual comprar",
    title: "Moedor de café: como escolher o melhor para o seu bolso e método de preparo",
    slug: "moedor-cafe-como-escolher",
    category: "Moagem",
    context: "Compare lâmina vs mó cônica. Marcas acessíveis (Porlex, Hario mini, moedores elétricos de entrada). Por que moedor de mó é sempre melhor.",
  },
  {
    keyword: "café em grãos vs café moído",
    title: "Café em grãos ou moído: qual dura mais e qual tem mais sabor",
    slug: "cafe-graos-vs-moido",
    category: "Moagem",
    context: "Oxidação do café moído (começa em 15 min), durabilidade comparada, quando moer. Recomende moer na hora para cafés especiais.",
  },

  // ── CONSERVAÇÃO ───────────────────────────────────────────────────────────
  {
    keyword: "como guardar café em casa",
    title: "Como guardar café em casa: o guia definitivo para preservar o frescor",
    slug: "como-guardar-cafe-em-casa",
    category: "Conservação",
    context: "4 inimigos do café: luz, calor, umidade, ar. Recipiente ideal, onde guardar (longe do fogão). Mito de guardar na geladeira.",
  },
  {
    keyword: "café na geladeira pode guardar",
    title: "Café na geladeira: pode ou não pode? A resposta definitiva",
    slug: "cafe-na-geladeira",
    category: "Conservação",
    context: "Explique por que a geladeira faz o café absorver odores e condensação atrapalha. Cold brew na geladeira é diferente de grãos/moído. Exceção: freezer para longo prazo.",
  },
  {
    keyword: "quanto tempo dura café moído",
    title: "Quanto tempo dura o café moído? E o café em grãos?",
    slug: "quanto-tempo-dura-cafe-moido",
    category: "Conservação",
    context: "Prazos realistas: moído em pote fechado (2 semanas), grãos (1 mês após abertura), embalagem fechada (até data de validade). Diferença entre café 'vencido' e café ruim.",
  },
  {
    keyword: "pote hermético para café qual usar",
    title: "Pote hermético para café: qual é o ideal e onde comprar",
    slug: "pote-hermetico-cafe",
    category: "Conservação",
    context: "Características de um bom pote (válvula de degaseificação, vedação, opaco). Materiais (vidro vs plástico vs metal). Indicações de produtos.",
  },

  // ── SAÚDE ─────────────────────────────────────────────────────────────────
  {
    keyword: "benefícios do café para saúde",
    title: "Benefícios do café para a saúde: o que a ciência realmente diz",
    slug: "beneficios-cafe-saude",
    category: "Saúde",
    context: "Antioxidantes, redução de risco de Parkinson/Alzheimer/diabetes tipo 2, melhora cognitiva. Cite estudos sem exagero. Enfatize qualidade do café (especial > commodity).",
  },
  {
    keyword: "quanto café posso tomar por dia",
    title: "Quanto café posso tomar por dia? A recomendação da ciência",
    slug: "quantas-xícaras-de-cafe-por-dia",
    category: "Saúde",
    context: "400mg de cafeína/dia para adultos saudáveis (EFSA/FDA). Quanto café isso representa. Grupos que devem reduzir (grávidas, hipertensos, etc).",
  },
  {
    keyword: "café e pressão arterial",
    title: "Café e pressão arterial: quem pode beber e em que quantidade",
    slug: "cafe-pressao-arterial",
    category: "Saúde",
    context: "Efeito agudo vs crônico, tolerância à cafeína, diferença entre hipertensos controlados e não controlados. Não é proibição, é moderação.",
  },
  {
    keyword: "cafeína quanto tem no café",
    title: "Quanta cafeína tem no café? Comparação por método e tipo de bebida",
    slug: "cafeina-quanto-tem-no-cafe",
    category: "Saúde",
    context: "Tabela: espresso (60–80mg/dose), coado (80–120mg/copo), cold brew (mais concentrado). Compare com Red Bull, chá, chocolate.",
  },
  {
    keyword: "café antes do treino funciona",
    title: "Café antes do treino: funciona mesmo? O que a ciência diz",
    slug: "cafe-antes-do-treino",
    category: "Saúde",
    context: "Cafeína como ergogênico comprovado (força, resistência, foco). Quanto tomar, quando, efeitos colaterais possíveis.",
  },
  {
    keyword: "café em jejum faz mal",
    title: "Café em jejum faz mal? A resposta honesta para quem não consegue esperar",
    slug: "cafe-em-jejum",
    category: "Saúde",
    context: "Aumento de acidez gástrica, cortisol matinal, para quem é sensível vs para quem não é. Não tem resposta universal — depende do indivíduo.",
  },

  // ── EQUIPAMENTOS ──────────────────────────────────────────────────────────
  {
    keyword: "kit café especial para iniciantes",
    title: "Kit café especial para iniciantes: o que comprar para começar do jeito certo",
    slug: "kit-cafe-especial-iniciantes",
    category: "Equipamentos",
    context: "Moedor de mó, coador V60 ou Hario, balança, chaleira bico fino, termômetro, café especial de qualidade. Monte kits em faixas de preço (R$100, R$300, R$600+).",
  },
  {
    keyword: "chaleira bico fino para que serve",
    title: "Chaleira bico fino: para que serve e vale a pena comprar para café especial",
    slug: "chaleira-bico-fino-cafe",
    category: "Equipamentos",
    context: "Controle de fluxo no despejo, por que importa para extração uniforme no V60. Compare com chaleira comum. Marcas (Fellow Stagg, Hario Buono, opções mais baratas).",
  },
  {
    keyword: "balança de cozinha para café",
    title: "Balança para café: vale a pena? Como usar e o que muda na xícara",
    slug: "balanca-cafe-especial",
    category: "Equipamentos",
    context: "Precisão de 0,1g para espresso, 1g para métodos filtrados. Como usar balança com timer. Marcas (Acaia, Timemore e opções baratas da Amazon).",
  },

  // ── BEBIDAS & RECEITAS ────────────────────────────────────────────────────
  {
    keyword: "como fazer café gelado em casa",
    title: "Como fazer café gelado em casa: 3 receitas rápidas e fáceis",
    slug: "cafe-gelado-em-casa",
    category: "Receitas",
    context: "Receita 1: coado direto no gelo. Receita 2: cold brew simples. Receita 3: café com leite gelado e xarope. Proporções e dicas de apresentação.",
  },
  {
    keyword: "café com leite vegetal",
    title: "Café com leite vegetal: qual combina melhor e como preparar",
    slug: "cafe-leite-vegetal",
    category: "Receitas",
    context: "Compare aveia (mais cremosa, leve dulçor), amêndoa (mais seca), coco (toque tropical), soja (mais neutra). Impacto na acidez do café. Leites para barista.",
  },
  {
    keyword: "dalgona coffee receita",
    title: "Dalgona coffee: a receita completa do café batido que conquistou o mundo",
    slug: "dalgona-coffee-receita",
    category: "Receitas",
    context: "Proporções (café solúvel, açúcar, água quente 1:1:1), técnica de bater, versão com café especial em pó. História do viral no TikTok.",
  },
  {
    keyword: "cold brew concentrado receita",
    title: "Cold brew concentrado: a receita que rende a semana toda",
    slug: "cold-brew-concentrado-receita",
    category: "Receitas",
    context: "Proporção 1:5 (cafe:água), 18–24h de extração, filtrar bem, diluir 1:1 na hora de beber. Validade de 2 semanas na geladeira.",
  },
  {
    keyword: "como fazer cappuccino em casa sem máquina",
    title: "Como fazer cappuccino em casa sem máquina de espresso",
    slug: "cappuccino-em-casa-sem-maquina",
    category: "Receitas",
    context: "Usar café forte (moka pot ou AeroPress), vaporizar leite com mixer de mão, técnica de microespuma. Proporções tradicionais.",
  },

  // ── CULTURA & NEGÓCIOS ────────────────────────────────────────────────────
  {
    keyword: "como escolher um café especial para comprar",
    title: "Como escolher um café especial: o que olhar antes de comprar",
    slug: "como-escolher-cafe-especial",
    category: "Curadoria",
    context: "Data de torra, pontuação SCA, origem, processo, notas sensoriais, transparência da marca. Red flags de marcas que usam 'especial' como marketing.",
  },
  {
    keyword: "diferença café especial e café gourmet",
    title: "Café especial vs café gourmet: qual é a diferença real",
    slug: "cafe-especial-vs-gourmet",
    category: "Curadoria",
    context: "Café gourmet é um termo de marketing sem padrão técnico. Café especial tem certificação SCA com pontuação mínima. Explique o que realmente garante qualidade.",
  },
  {
    keyword: "notas sensoriais no café o que significam",
    title: "Notas sensoriais no café: o que realmente significam e como percebê-las",
    slug: "notas-sensoriais-cafe",
    category: "Curadoria",
    context: "Explique de onde vêm as notas (origem, processo, torra), como treinar o paladar, por que não são aroma artificial. Roda de sabores WCR.",
  },
  {
    keyword: "assinar café especial vale a pena",
    title: "Assinatura de café especial vale a pena? O guia honesto para decidir",
    slug: "assinatura-cafe-especial",
    category: "Curadoria",
    context: "Benefícios: torra fresca, praticidade, descobrir origens. Para quem é ideal. O que perguntar antes de assinar. Mencione a assinatura da Ordo.",
  },
  {
    keyword: "variedades de café especial catuai bourbon",
    title: "Variedades de café: Bourbon, Catuaí, Geisha e outras que você precisa conhecer",
    slug: "variedades-cafe-especial",
    category: "Origem",
    context: "Explique as variedades/cultivares mais comuns no Brasil especial: Bourbon Amarelo, Catuaí, Red Catuaí, Acauã, Geisha, Pacamara. Perfil de sabor de cada.",
  },
  {
    keyword: "como perceber café sub ou sobre-extraído",
    title: "Café fraco, amargo ou ácido demais? Como identificar e corrigir na hora",
    slug: "cafe-sub-sobre-extraido",
    category: "Preparo",
    context: "Sub-extração: ácido, aguado, fraco. Sobre-extração: amargo, adstringente. Como ajustar: moagem, proporção, temperatura, tempo de extração.",
  },
];
