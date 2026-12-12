import { a, defineData, type ClientSchema } from '@aws-amplify/backend';
import { catalog } from '../functions/catalog/resource';
import { matching } from '../functions/matching/resource';
import { proposals } from '../functions/proposals/resource';
import { agreements } from '../functions/agreements/resource';
import { moderation } from '../functions/moderation/resource';

// Modelos según docs/data-model.md (APROBADO, PR #9): §4 campos, §5 índices,
// §7 reglas de lectura (mutaciones y suscripciones deshabilitadas, ADR-004).
const schema = a.schema({
  // ---- Enumeraciones (§3) ----
  Modality: a.enum(['ONLINE', 'IN_PERSON', 'HYBRID']),
  UserStatus: a.enum(['ACTIVE', 'SUSPENDED']),
  PublicationStatus: a.enum([
    'DRAFT',
    'ACTIVE',
    'PAUSED',
    'CLOSED',
    'MODERATED',
  ]),
  BusinessStatus: a.enum(['ACTIVE', 'INACTIVE', 'MODERATED']),
  ProposalStatus: a.enum([
    'PENDING',
    'NEGOTIATING',
    'ACCEPTED',
    'REJECTED',
    'CANCELLED',
  ]),
  AgreementStatus: a.enum([
    'ACCEPTED',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED',
    'DISPUTED',
  ]),
  ConfirmationType: a.enum(['COMMITMENT_FULFILLED']),
  ReportStatus: a.enum(['OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED']),
  ReportReason: a.enum([
    'SPAM',
    'INAPPROPRIATE_CONTENT',
    'FRAUD_OR_MISLEADING',
    'NON_COMPLIANCE',
    'HARASSMENT',
    'OTHER',
  ]),
  ResolutionAction: a.enum([
    'DISMISS',
    'RESUME_AGREEMENT',
    'CANCEL_AGREEMENT',
    'MODERATE_PUBLICATION',
    'SUSPEND_USER',
  ]),
  NotificationEvent: a.enum([
    'PROPOSAL_RECEIVED',
    'PROPOSAL_CHANGES_REQUESTED',
    'PROPOSAL_ACCEPTED',
    'PROPOSAL_REJECTED',
    'PROPOSAL_CANCELLED',
    'AGREEMENT_CREATED',
    'AGREEMENT_STARTED',
    'COUNTERPART_CONFIRMED',
    'AGREEMENT_COMPLETED',
    'CANCELLATION_REQUESTED',
    'AGREEMENT_CANCELLED',
    'AGREEMENT_DISPUTED',
    'REVIEW_RECEIVED',
    'PUBLICATION_MODERATED',
    'ACCOUNT_SUSPENDED',
    'REPORT_RESOLVED',
  ]),
  EmailStatus: a.enum(['PENDING', 'SENT', 'SKIPPED', 'FAILED']),

  // ---- Tipos públicos (§6.6; sin email/phone/firstName/lastName/cognitoSub) ----
  RatingSummary: a.customType({
    average: a.float(),
    total: a.integer(),
    fulfillmentAverage: a.float(),
    communicationAverage: a.float(),
    completedExchanges: a.integer(),
  }),
  PublicProfile: a.customType({
    id: a.id().required(),
    displayName: a.string(),
    avatarUrl: a.url(),
    bio: a.string(),
    city: a.string(),
    commune: a.string(),
    modality: a.ref('Modality'),
    portfolioUrl: a.url(),
    rating: a.ref('RatingSummary'),
  }),
  PagedPublicProfiles: a.customType({
    items: a.ref('PublicProfile').array(),
    nextToken: a.string(),
  }),
  PingResult: a.customType({
    ok: a.boolean().required(),
    at: a.datetime().required(),
    stage: a.string(),
  }),
  // Proyección pública de publicaciones (sin PII del dueño; solo displayName).
  PublicOffer: a.customType({
    id: a.id().required(),
    title: a.string(),
    description: a.string(),
    modality: a.ref('Modality'),
    city: a.string(),
    commune: a.string(),
    estimatedHours: a.float(),
    availability: a.string(),
    requirements: a.string(),
    status: a.ref('PublicationStatus'),
    createdAt: a.datetime(),
    categoryId: a.id(),
    categoryName: a.string(),
    skillId: a.id(),
    skillName: a.string(),
    ownerId: a.id(),
    ownerDisplayName: a.string(),
  }),
  PagedOffers: a.customType({
    items: a.ref('PublicOffer').array(),
    nextToken: a.string(),
  }),
  PublicNeed: a.customType({
    id: a.id().required(),
    title: a.string(),
    description: a.string(),
    modality: a.ref('Modality'),
    city: a.string(),
    commune: a.string(),
    expectedHours: a.float(),
    deadline: a.date(),
    status: a.ref('PublicationStatus'),
    createdAt: a.datetime(),
    categoryId: a.id(),
    categoryName: a.string(),
    skillId: a.id(),
    skillName: a.string(),
    ownerId: a.id(),
    ownerDisplayName: a.string(),
  }),
  PagedNeeds: a.customType({
    items: a.ref('PublicNeed').array(),
    nextToken: a.string(),
  }),

  // ---- Intercambios: matching, propuestas, acuerdos ----
  MatchCounterpart: a.customType({
    id: a.id(),
    displayName: a.string(),
    city: a.string(),
  }),
  Match: a.customType({
    id: a.id().required(),
    kind: a.string().required(),
    score: a.float(),
    reciprocal: a.boolean(),
    reasons: a.string().array(),
    myPublicationId: a.id(),
    myPublicationTitle: a.string(),
    theirOffer: a.ref('PublicOffer'),
    theirNeed: a.ref('PublicNeed'),
    counterpart: a.ref('MatchCounterpart'),
    createdAt: a.datetime(),
  }),
  ProposalView: a.customType({
    id: a.id().required(),
    status: a.ref('ProposalStatus'),
    message: a.string(),
    direction: a.string(),
    senderId: a.id(),
    receiverId: a.id(),
    senderOfferId: a.id(),
    receiverOfferId: a.id(),
    requestedNeedId: a.id(),
    proposedTerms: a.json(),
    counterpartId: a.id(),
    counterpartDisplayName: a.string(),
    counterpartCity: a.string(),
    senderOfferTitle: a.string(),
    receiverOfferTitle: a.string(),
    requestedNeedTitle: a.string(),
    createdAt: a.datetime(),
    updatedAt: a.datetime(),
  }),
  ConfirmationView: a.customType({
    participantId: a.id(),
    notes: a.string(),
    confirmedAt: a.datetime(),
  }),
  AgreementView: a.customType({
    id: a.id().required(),
    proposalId: a.id(),
    status: a.ref('AgreementStatus'),
    termsSnapshot: a.json(),
    acceptedAt: a.datetime(),
    startedAt: a.datetime(),
    completedAt: a.datetime(),
    participantAId: a.id(),
    participantBId: a.id(),
    confirmedByA: a.boolean(),
    confirmedByB: a.boolean(),
    iAmA: a.boolean(),
    counterpartId: a.id(),
    counterpartDisplayName: a.string(),
    counterpartCity: a.string(),
    senderOfferTitle: a.string(),
    receiverOfferTitle: a.string(),
    requestedNeedTitle: a.string(),
    confirmations: a.ref('ConfirmationView').array(),
    updatedAt: a.datetime(),
  }),

  // ---- Panel de administración (solo ADMIN, sin PII) ----
  TopCategory: a.customType({
    categoryId: a.id(),
    name: a.string(),
    count: a.integer(),
  }),
  AdminMetrics: a.customType({
    totalUsers: a.integer(),
    profilesCompleted: a.integer(),
    activeOffers: a.integer(),
    activeNeeds: a.integer(),
    totalProposals: a.integer(),
    acceptedProposals: a.integer(),
    completedAgreements: a.integer(),
    inProgressAgreements: a.integer(),
    hoursExchanged: a.float(),
    topCategories: a.ref('TopCategory').array(),
    generatedAt: a.datetime(),
  }),
  AdminUserView: a.customType({
    id: a.id(),
    displayName: a.string(),
    city: a.string(),
    status: a.ref('UserStatus'),
    profileCompleted: a.boolean(),
    completedExchanges: a.integer(),
    createdAt: a.datetime(),
  }),
  PagedAdminUsers: a.customType({
    items: a.ref('AdminUserView').array(),
    nextToken: a.string(),
  }),
  AdminPublicationView: a.customType({
    id: a.id(),
    kind: a.string(),
    title: a.string(),
    categoryName: a.string(),
    ownerDisplayName: a.string(),
    status: a.ref('PublicationStatus'),
    createdAt: a.datetime(),
  }),
  PagedAdminPublications: a.customType({
    items: a.ref('AdminPublicationView').array(),
    nextToken: a.string(),
  }),
  AdminAgreementView: a.customType({
    id: a.id(),
    participantADisplayName: a.string(),
    participantBDisplayName: a.string(),
    status: a.ref('AgreementStatus'),
    offeredTitle: a.string(),
    requestedTitle: a.string(),
    acceptedAt: a.datetime(),
    startedAt: a.datetime(),
    completedAt: a.datetime(),
  }),
  PagedAdminAgreements: a.customType({
    items: a.ref('AdminAgreementView').array(),
    nextToken: a.string(),
  }),

  // ---- Asistente IA (Bedrock vía AI Kit) ----
  DraftPublication: a.customType({
    title: a.string(),
    description: a.string(),
    skillId: a.string(),
    skillName: a.string(),
    modality: a.string(),
    hours: a.float(),
    availability: a.string(),
    deadlineDays: a.integer(),
  }),
  DraftProposal: a.customType({
    message: a.string(),
    offeredTitle: a.string(),
    offeredHours: a.float(),
    requestedTitle: a.string(),
    requestedHours: a.float(),
    conditions: a.string(),
    dueInDays: a.integer(),
  }),

  // ---- Operaciones personalizadas (TC-004.4/004.6) ----
  // AppSync reporta los errores de Lambda como errorType 'Lambda:Unhandled';
  // el código AppError viaja al inicio de error.message ('CODE: …') — ver
  // src/lib/api/errors.ts.
  ping: a
    .query()
    .returns(a.ref('PingResult'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(catalog)),
  createMyProfile: a
    .mutation()
    .arguments({
      displayName: a.string().required(),
      firstName: a.string().required(),
      lastName: a.string().required(),
      bio: a.string(),
      city: a.string(),
      commune: a.string(),
      modality: a.ref('Modality'),
      portfolioUrl: a.url(),
      phone: a.string(),
      avatarKey: a.string(),
    })
    .returns(a.ref('PublicProfile'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(catalog)),
  updateMyProfile: a
    .mutation()
    .arguments({
      displayName: a.string(),
      firstName: a.string(),
      lastName: a.string(),
      bio: a.string(),
      city: a.string(),
      commune: a.string(),
      modality: a.ref('Modality'),
      portfolioUrl: a.url(),
      phone: a.string(),
      avatarKey: a.string(),
    })
    .returns(a.ref('PublicProfile'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(catalog)),
  getPublicProfile: a
    .query()
    .arguments({ id: a.id().required() })
    .returns(a.ref('PublicProfile'))
    .authorization((allow) => [allow.guest(), allow.authenticated()])
    .handler(a.handler.function(catalog)),
  listPublicProfiles: a
    .query()
    .arguments({ limit: a.integer(), nextToken: a.string() })
    .returns(a.ref('PagedPublicProfiles'))
    .authorization((allow) => [allow.guest(), allow.authenticated()])
    .handler(a.handler.function(catalog)),

  // ---- Marketplace: ofertas y necesidades (TC-0xx, catálogo) ----
  createOffer: a
    .mutation()
    .arguments({
      skillId: a.id().required(),
      title: a.string().required(),
      description: a.string().required(),
      modality: a.ref('Modality').required(),
      city: a.string(),
      commune: a.string(),
      estimatedHours: a.float().required(),
      availability: a.string(),
      requirements: a.string(),
    })
    .returns(a.ref('Offers'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(catalog)),
  updateOffer: a
    .mutation()
    .arguments({
      id: a.id().required(),
      skillId: a.id(),
      title: a.string(),
      description: a.string(),
      modality: a.ref('Modality'),
      city: a.string(),
      commune: a.string(),
      estimatedHours: a.float(),
      availability: a.string(),
      requirements: a.string(),
    })
    .returns(a.ref('Offers'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(catalog)),
  closeOffer: a
    .mutation()
    .arguments({ id: a.id().required() })
    .returns(a.ref('Offers'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(catalog)),
  getOffer: a
    .query()
    .arguments({ id: a.id().required() })
    .returns(a.ref('PublicOffer'))
    .authorization((allow) => [allow.guest(), allow.authenticated()])
    .handler(a.handler.function(catalog)),
  listPublicOffers: a
    .query()
    .arguments({
      categoryId: a.id(),
      city: a.string(),
      modality: a.ref('Modality'),
      keyword: a.string(),
      limit: a.integer(),
      nextToken: a.string(),
    })
    .returns(a.ref('PagedOffers'))
    .authorization((allow) => [allow.guest(), allow.authenticated()])
    .handler(a.handler.function(catalog)),

  createNeed: a
    .mutation()
    .arguments({
      skillId: a.id().required(),
      title: a.string().required(),
      description: a.string().required(),
      modality: a.ref('Modality').required(),
      city: a.string(),
      commune: a.string(),
      expectedHours: a.float().required(),
      deadline: a.string().required(),
    })
    .returns(a.ref('Needs'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(catalog)),
  updateNeed: a
    .mutation()
    .arguments({
      id: a.id().required(),
      skillId: a.id(),
      title: a.string(),
      description: a.string(),
      modality: a.ref('Modality'),
      city: a.string(),
      commune: a.string(),
      expectedHours: a.float(),
      deadline: a.string(),
    })
    .returns(a.ref('Needs'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(catalog)),
  closeNeed: a
    .mutation()
    .arguments({ id: a.id().required() })
    .returns(a.ref('Needs'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(catalog)),
  getNeed: a
    .query()
    .arguments({ id: a.id().required() })
    .returns(a.ref('PublicNeed'))
    .authorization((allow) => [allow.guest(), allow.authenticated()])
    .handler(a.handler.function(catalog)),
  listPublicNeeds: a
    .query()
    .arguments({
      categoryId: a.id(),
      city: a.string(),
      modality: a.ref('Modality'),
      keyword: a.string(),
      limit: a.integer(),
      nextToken: a.string(),
    })
    .returns(a.ref('PagedNeeds'))
    .authorization((allow) => [allow.guest(), allow.authenticated()])
    .handler(a.handler.function(catalog)),

  // ---- Coincidencias (matching) ----
  getMyMatches: a
    .query()
    .returns(a.ref('Match').array())
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(matching)),

  // ---- Propuestas (proposals) ----
  createProposal: a
    .mutation()
    .arguments({
      receiverId: a.id().required(),
      senderOfferId: a.id(),
      receiverOfferId: a.id(),
      requestedNeedId: a.id(),
      message: a.string(),
      terms: a.json().required(),
    })
    .returns(a.ref('ProposalView'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(proposals)),
  acceptProposal: a
    .mutation()
    .arguments({ id: a.id().required() })
    .returns(a.json())
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(proposals)),
  rejectProposal: a
    .mutation()
    .arguments({ id: a.id().required() })
    .returns(a.ref('ProposalView'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(proposals)),
  cancelProposal: a
    .mutation()
    .arguments({ id: a.id().required() })
    .returns(a.ref('ProposalView'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(proposals)),
  listMyProposals: a
    .query()
    .returns(a.ref('ProposalView').array())
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(proposals)),

  // ---- Acuerdos (agreements) ----
  startAgreement: a
    .mutation()
    .arguments({ id: a.id().required() })
    .returns(a.ref('AgreementView'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(agreements)),
  confirmCommitment: a
    .mutation()
    .arguments({ id: a.id().required(), notes: a.string() })
    .returns(a.ref('AgreementView'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(agreements)),
  listMyAgreements: a
    .query()
    .returns(a.ref('AgreementView').array())
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(agreements)),
  getAgreementDetail: a
    .query()
    .arguments({ id: a.id().required() })
    .returns(a.ref('AgreementView'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(agreements)),

  // ---- Panel de administración (moderation; el handler también exige ADMIN) ----
  getAdminMetrics: a
    .query()
    .returns(a.ref('AdminMetrics'))
    .authorization((allow) => [allow.group('ADMIN')])
    .handler(a.handler.function(moderation)),
  listUsersForAdmin: a
    .query()
    .arguments({
      status: a.ref('UserStatus'),
      limit: a.integer(),
      nextToken: a.string(),
    })
    .returns(a.ref('PagedAdminUsers'))
    .authorization((allow) => [allow.group('ADMIN')])
    .handler(a.handler.function(moderation)),
  listPublicationsForAdmin: a
    .query()
    .arguments({
      kind: a.string().required(),
      status: a.ref('PublicationStatus'),
      limit: a.integer(),
      nextToken: a.string(),
    })
    .returns(a.ref('PagedAdminPublications'))
    .authorization((allow) => [allow.group('ADMIN')])
    .handler(a.handler.function(moderation)),
  listAgreementsForAdmin: a
    .query()
    .arguments({
      status: a.ref('AgreementStatus'),
      limit: a.integer(),
      nextToken: a.string(),
    })
    .returns(a.ref('PagedAdminAgreements'))
    .authorization((allow) => [allow.group('ADMIN')])
    .handler(a.handler.function(moderation)),

  // ---- Asistente IA (Bedrock, AI Kit). Nunca enviar PII en los argumentos. ----
  draftPublication: a
    .generation({
      aiModel: a.ai.model('Claude Haiku 4.5'),
      systemPrompt: `Eres el asistente de redacción de TalentoCircular, una plataforma chilena de intercambio de talentos y servicios sin dinero de por medio.
El usuario describe en texto informal lo que quiere publicar y recibes el catálogo real de categorías y habilidades (JSON en 'categories').
Reglas:
- 'kind' OFFER = ofrezco un servicio; NEED = necesito un servicio.
- title: 5 a 120 caracteres, claro, honesto y profesional, en español de Chile.
- description: 20 a 600 caracteres, concreta; no inventes credenciales, años de experiencia ni certificaciones.
- skillId: elige SOLO un id de la lista entregada (el más cercano si ninguno calza exacto).
- skillName: el nombre EXACTO de la habilidad elegida, tal como aparece en la lista.
- modality: 'ONLINE', 'IN_PERSON' u 'HYBRID'.
- hours: número positivo razonable (horas estimadas/esperadas).
- availability: texto breve de disponibilidad (para ofertas); vacío si no aplica.
- deadlineDays: entero positivo en días desde hoy (solo para necesidades); 0 si no aplica.
- Nunca incluyas precios ni menciones a dinero, ni datos de contacto (teléfonos, correos, redes, direcciones).
- Si el texto no se relaciona con un servicio o talento intercambiable, o es inapropiado, responde title vacío.`,
      inferenceConfiguration: { maxTokens: 800, temperature: 0.4 },
    })
    .arguments({
      kind: a.string().required(),
      text: a.string().required(),
      categories: a.string().required(),
    })
    .returns(a.ref('DraftPublication'))
    .authorization((allow) => allow.authenticated()),

  draftProposal: a
    .generation({
      aiModel: a.ai.model('Claude Haiku 4.5'),
      systemPrompt: `Eres el asistente de propuestas de TalentoCircular, una plataforma chilena de intercambio de talentos sin dinero.
Redacta el borrador de una propuesta de intercambio entre dos personas.
Reglas:
- message: 1 a 3 frases cordiales en español de Chile; usa 'counterpartFirstName' si viene.
- offeredTitle/offeredHours: lo que el remitente ofrece (a partir de 'myPublication').
- requestedTitle/requestedHours: lo que pide (a partir de 'theirPublication'); mantén horas equilibradas entre ambas partes.
- conditions: condiciones simples y razonables (puede quedar vacío).
- dueInDays: entero de días razonable para concretar (0 si no aplica).
- Nunca incluyas precios ni dinero, ni datos de contacto.
- Sé honesto: no prometas credenciales ni resultados que no estén en las publicaciones.`,
      inferenceConfiguration: { maxTokens: 800, temperature: 0.4 },
    })
    .arguments({
      myPublication: a.string().required(),
      theirPublication: a.string().required(),
      counterpartFirstName: a.string(),
    })
    .returns(a.ref('DraftProposal'))
    .authorization((allow) => allow.authenticated()),

  // ---- 4.1 Users ----
  Users: a
    .model({
      id: a.id().required(),
      cognitoSub: a.string().required(),
      firstName: a.string().required(),
      lastName: a.string().required(),
      displayName: a.string().required(),
      email: a.email().required(),
      phone: a.string(),
      avatarKey: a.string(),
      bio: a.string(),
      city: a.string(),
      commune: a.string(),
      countryCode: a.string().required(),
      modality: a.ref('Modality'),
      portfolioUrl: a.url(),
      status: a.ref('UserStatus').required(),
      profileCompleted: a.boolean().required(),
      ratingCount: a.integer().required(),
      ratingSum: a.integer().required(),
      fulfillmentSum: a.integer().required(),
      communicationSum: a.integer().required(),
      completedExchanges: a.integer().required(),
      version: a.integer().required(),
      createdAt: a.datetime().required(),
      updatedAt: a.datetime().required(),
    })
    .authorization((allow) => [
      allow.ownerDefinedIn('cognitoSub').identityClaim('sub').to(['read']),
      allow.group('ADMIN').to(['read']),
    ])
    .secondaryIndexes((index) => [
      index('status')
        .sortKeys(['createdAt'])
        .name('byStatus')
        .queryField('listUsersByStatus'),
    ])
    .disableOperations(['mutations', 'subscriptions']),

  // ---- 4.2 BusinessProfiles ----
  BusinessProfiles: a
    .model({
      ownerId: a.id().required(),
      name: a.string().required(),
      description: a.string(),
      categoryId: a.id().required(),
      logoKey: a.string(),
      website: a.url(),
      city: a.string(),
      commune: a.string(),
      status: a.ref('BusinessStatus').required(),
      version: a.integer().required(),
      createdAt: a.datetime().required(),
      updatedAt: a.datetime().required(),
    })
    .authorization((allow) => [
      allow.ownerDefinedIn('ownerId').identityClaim('sub').to(['read']),
      allow.group('ADMIN').to(['read']),
    ])
    .secondaryIndexes((index) => [
      index('ownerId')
        .sortKeys(['createdAt'])
        .name('byOwner')
        .queryField('listBusinessProfilesByOwner'),
    ])
    .disableOperations(['mutations', 'subscriptions']),

  // ---- 4.3 Categories ----
  Categories: a
    .model({
      name: a.string().required(),
      slug: a.string().required(),
      description: a.string(),
      parentId: a.id(),
      isActive: a.boolean().required(),
      scope: a.string().required(),
      createdAt: a.datetime().required(),
      updatedAt: a.datetime().required(),
    })
    .authorization((allow) => [
      allow.guest().to(['read']),
      allow.authenticated().to(['read']),
    ])
    .secondaryIndexes((index) => [
      index('scope')
        .sortKeys(['name'])
        .name('byScope')
        .queryField('listCategoriesByScope'),
    ])
    .disableOperations(['mutations', 'subscriptions']),

  // ---- 4.4 Skills ----
  Skills: a
    .model({
      categoryId: a.id().required(),
      name: a.string().required(),
      slug: a.string().required(),
      description: a.string(),
      isActive: a.boolean().required(),
      createdAt: a.datetime().required(),
      updatedAt: a.datetime().required(),
    })
    .authorization((allow) => [
      allow.guest().to(['read']),
      allow.authenticated().to(['read']),
    ])
    .secondaryIndexes((index) => [
      index('categoryId')
        .sortKeys(['name'])
        .name('byCategory')
        .queryField('listSkillsByCategory'),
    ])
    .disableOperations(['mutations', 'subscriptions']),

  // ---- 4.5 Offers / 4.6 Needs (misma forma) ----
  Offers: a
    .model({
      ownerId: a.id().required(),
      businessId: a.id(),
      skillId: a.id().required(),
      categoryId: a.id().required(),
      title: a.string().required(),
      description: a.string().required(),
      modality: a.ref('Modality').required(),
      city: a.string(),
      commune: a.string(),
      estimatedHours: a.float().required(),
      availability: a.string(),
      requirements: a.string(),
      status: a.ref('PublicationStatus').required(),
      searchText: a.string().required(),
      gsiStatusCreated: a.string().required(),
      moderationReason: a.string(),
      version: a.integer().required(),
      createdAt: a.datetime().required(),
      updatedAt: a.datetime().required(),
    })
    .authorization((allow) => [
      allow.ownerDefinedIn('ownerId').identityClaim('sub').to(['read']),
      allow.group('ADMIN').to(['read']),
    ])
    .secondaryIndexes((index) => [
      index('ownerId')
        .sortKeys(['createdAt'])
        .name('byOwner')
        .queryField('listOffersByOwner'),
      index('categoryId')
        .sortKeys(['gsiStatusCreated'])
        .name('byCategoryStatus')
        .queryField('listOffersByCategoryStatus'),
      index('city')
        .sortKeys(['gsiStatusCreated'])
        .name('byCityStatus')
        .queryField('listOffersByCityStatus'),
      index('status')
        .sortKeys(['createdAt'])
        .name('byStatus')
        .queryField('listOffersByStatus'),
    ])
    .disableOperations(['mutations', 'subscriptions']),

  Needs: a
    .model({
      ownerId: a.id().required(),
      businessId: a.id(),
      skillId: a.id().required(),
      categoryId: a.id().required(),
      title: a.string().required(),
      description: a.string().required(),
      modality: a.ref('Modality').required(),
      city: a.string(),
      commune: a.string(),
      expectedHours: a.float().required(),
      deadline: a.date().required(),
      status: a.ref('PublicationStatus').required(),
      searchText: a.string().required(),
      gsiStatusCreated: a.string().required(),
      moderationReason: a.string(),
      version: a.integer().required(),
      createdAt: a.datetime().required(),
      updatedAt: a.datetime().required(),
    })
    .authorization((allow) => [
      allow.ownerDefinedIn('ownerId').identityClaim('sub').to(['read']),
      allow.group('ADMIN').to(['read']),
    ])
    .secondaryIndexes((index) => [
      index('ownerId')
        .sortKeys(['createdAt'])
        .name('byOwner')
        .queryField('listNeedsByOwner'),
      index('categoryId')
        .sortKeys(['gsiStatusCreated'])
        .name('byCategoryStatus')
        .queryField('listNeedsByCategoryStatus'),
      index('city')
        .sortKeys(['gsiStatusCreated'])
        .name('byCityStatus')
        .queryField('listNeedsByCityStatus'),
      index('status')
        .sortKeys(['createdAt'])
        .name('byStatus')
        .queryField('listNeedsByStatus'),
    ])
    .disableOperations(['mutations', 'subscriptions']),

  // ---- 4.7 ExchangeProposals ----
  ExchangeProposals: a
    .model({
      senderId: a.id().required(),
      receiverId: a.id().required(),
      senderOfferId: a.id(),
      receiverOfferId: a.id(),
      requestedNeedId: a.id(),
      message: a.string(),
      proposedTerms: a.json().required(),
      status: a.ref('ProposalStatus').required(),
      participantIds: a.string().array().required(),
      currentRevision: a.integer().required(),
      gsiStatusUpdated: a.string().required(),
      lockKey: a.string().required(),
      version: a.integer().required(),
      createdAt: a.datetime().required(),
      updatedAt: a.datetime().required(),
    })
    .authorization((allow) => [
      allow.ownersDefinedIn('participantIds').identityClaim('sub').to(['read']),
      allow.group('ADMIN').to(['read']),
    ])
    .secondaryIndexes((index) => [
      index('senderId')
        .sortKeys(['createdAt'])
        .name('bySender')
        .queryField('listProposalsBySender'),
      index('receiverId')
        .sortKeys(['gsiStatusUpdated'])
        .name('byReceiverStatus')
        .queryField('listProposalsByReceiverStatus'),
    ])
    .disableOperations(['mutations', 'subscriptions']),

  // ---- 4.8 ProposalRevisions ----
  ProposalRevisions: a
    .model({
      proposalId: a.id().required(),
      version: a.integer().required(),
      terms: a.json().required(),
      changedBy: a.id().required(),
      acceptedBySender: a.boolean().required(),
      acceptedByReceiver: a.boolean().required(),
      participantIds: a.string().array().required(),
      createdAt: a.datetime().required(),
    })
    .authorization((allow) => [
      allow.ownersDefinedIn('participantIds').identityClaim('sub').to(['read']),
      allow.group('ADMIN').to(['read']),
    ])
    .secondaryIndexes((index) => [
      index('proposalId')
        .sortKeys(['version'])
        .name('byProposal')
        .queryField('listRevisionsByProposal'),
    ])
    .disableOperations(['mutations', 'subscriptions']),

  // ---- 4.9 ExchangeAgreements ----
  ExchangeAgreements: a
    .model({
      proposalId: a.id().required(),
      participantAId: a.id().required(),
      participantBId: a.id().required(),
      termsSnapshot: a.json().required(),
      termsHash: a.string().required(),
      status: a.ref('AgreementStatus').required(),
      acceptedAt: a.datetime().required(),
      startedAt: a.datetime(),
      completedAt: a.datetime(),
      participantIds: a.string().array().required(),
      confirmedByA: a.boolean().required(),
      confirmedByB: a.boolean().required(),
      cancellationRequestedBy: a.id(),
      cancellationReason: a.string(),
      contactSharedByA: a.boolean().required(),
      contactSharedByB: a.boolean().required(),
      gsiStatusUpdated: a.string().required(),
      version: a.integer().required(),
      createdAt: a.datetime().required(),
      updatedAt: a.datetime().required(),
    })
    .authorization((allow) => [
      allow.ownersDefinedIn('participantIds').identityClaim('sub').to(['read']),
      allow.group('ADMIN').to(['read']),
    ])
    .secondaryIndexes((index) => [
      index('participantAId')
        .sortKeys(['gsiStatusUpdated'])
        .name('byParticipantA')
        .queryField('listAgreementsByParticipantA'),
      index('participantBId')
        .sortKeys(['gsiStatusUpdated'])
        .name('byParticipantB')
        .queryField('listAgreementsByParticipantB'),
      index('status')
        .sortKeys(['updatedAt'])
        .name('byStatus')
        .queryField('listAgreementsByStatus'),
    ])
    .disableOperations(['mutations', 'subscriptions']),

  // ---- 4.10 ExchangeConfirmations ----
  ExchangeConfirmations: a
    .model({
      agreementId: a.id().required(),
      participantId: a.id().required(),
      confirmationType: a.ref('ConfirmationType').required(),
      notes: a.string(),
      participantIds: a.string().array().required(),
      confirmedAt: a.datetime().required(),
    })
    .authorization((allow) => [
      allow.ownersDefinedIn('participantIds').identityClaim('sub').to(['read']),
      allow.group('ADMIN').to(['read']),
    ])
    .secondaryIndexes((index) => [
      index('agreementId')
        .sortKeys(['confirmedAt'])
        .name('byAgreement')
        .queryField('listConfirmationsByAgreement'),
    ])
    .disableOperations(['mutations', 'subscriptions']),

  // ---- 4.11 Reviews ----
  Reviews: a
    .model({
      agreementId: a.id().required(),
      reviewerId: a.id().required(),
      reviewedUserId: a.id().required(),
      rating: a.integer().required(),
      fulfillmentRating: a.integer().required(),
      communicationRating: a.integer().required(),
      comment: a.string(),
      createdAt: a.datetime().required(),
    })
    .authorization((allow) => [
      allow.ownerDefinedIn('reviewerId').identityClaim('sub').to(['read']),
      allow.ownerDefinedIn('reviewedUserId').identityClaim('sub').to(['read']),
      allow.group('ADMIN').to(['read']),
    ])
    .secondaryIndexes((index) => [
      index('reviewedUserId')
        .sortKeys(['createdAt'])
        .name('byReviewedUser')
        .queryField('listReviewsByReviewedUser'),
      index('agreementId')
        .sortKeys(['createdAt'])
        .name('byAgreement')
        .queryField('listReviewsByAgreement'),
    ])
    .disableOperations(['mutations', 'subscriptions']),

  // ---- 4.12 Reports ----
  Reports: a
    .model({
      reporterId: a.id().required(),
      reportedUserId: a.id(),
      agreementId: a.id(),
      offerId: a.id(),
      needId: a.id(),
      reason: a.ref('ReportReason').required(),
      description: a.string().required(),
      status: a.ref('ReportStatus').required(),
      resolution: a.string(),
      resolutionAction: a.ref('ResolutionAction'),
      resolvedBy: a.id(),
      resolvedAt: a.datetime(),
      version: a.integer().required(),
      createdAt: a.datetime().required(),
      updatedAt: a.datetime().required(),
    })
    .authorization((allow) => [allow.group('ADMIN').to(['read'])])
    .secondaryIndexes((index) => [
      index('status')
        .sortKeys(['createdAt'])
        .name('byStatus')
        .queryField('listReportsByStatus'),
    ])
    .disableOperations(['mutations', 'subscriptions']),

  // ---- 4.13 Notifications ----
  Notifications: a
    .model({
      recipientId: a.id().required(),
      eventType: a.ref('NotificationEvent').required(),
      title: a.string().required(),
      body: a.string().required(),
      resourceType: a.string(),
      resourceId: a.id(),
      readAt: a.datetime(),
      emailStatus: a.ref('EmailStatus').required(),
      emailSentAt: a.datetime(),
      createdAt: a.datetime().required(),
    })
    .authorization((allow) => [
      allow.ownerDefinedIn('recipientId').identityClaim('sub').to(['read']),
    ])
    .secondaryIndexes((index) => [
      index('recipientId')
        .sortKeys(['createdAt'])
        .name('byRecipient')
        .queryField('listNotificationsByRecipient'),
    ])
    .disableOperations(['mutations', 'subscriptions']),

  // ---- 4.14 Modelos técnicos: sin acceso de clientes ----
  UniquenessLock: a
    .model({
      resourceType: a.string(),
      resourceId: a.string(),
      createdAt: a.datetime().required(),
    })
    .authorization((allow) => [allow.group('ADMIN').to(['read'])])
    .disableOperations(['queries', 'mutations', 'subscriptions']),

  AdminAuditLog: a
    .model({
      adminId: a.id().required(),
      action: a.string().required(),
      targetType: a.string(),
      targetId: a.string(),
      reason: a.string(),
      details: a.json(),
      createdAt: a.datetime().required(),
    })
    .authorization((allow) => [allow.group('ADMIN').to(['read'])])
    .secondaryIndexes((index) => [
      index('adminId')
        .sortKeys(['createdAt'])
        .name('byAdmin')
        .queryField('listAuditLogByAdmin'),
      index('targetId')
        .sortKeys(['createdAt'])
        .name('byTarget')
        .queryField('listAuditLogByTarget'),
    ])
    .disableOperations(['queries', 'mutations', 'subscriptions']),

  MetricSnapshot: a
    .model({
      metrics: a.json(),
      createdAt: a.datetime().required(),
    })
    .authorization((allow) => [allow.group('ADMIN').to(['read'])])
    .disableOperations(['queries', 'mutations', 'subscriptions']),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
