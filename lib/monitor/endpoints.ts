export const API_BASE_URL = 'http://production-alb-24850384.us-east-1.elb.amazonaws.com'
export const API_REPO_URL = 'https://github.com/carlagesa/CocktailDB'
export const API_REGION = 'us-east-1'

export const REQUEST_TIMEOUT_MS = 10_000
export const SLOW_THRESHOLD_MS = 1_500
export const CHECK_INTERVAL_MS = 30_000
export const HISTORY_LIMIT = 60

export const ENDPOINT_GROUPS = [
  'Infrastructure',
  'Cocktails',
  'Ingredients',
  'Filters & lists',
  'Authentication',
] as const

export type EndpointGroup = (typeof ENDPOINT_GROUPS)[number]

export interface EndpointConfig {
  id: string
  name: string
  group: EndpointGroup
  method: 'GET'
  path: string
  expectedStatus: number[]
  description: string
  validateHealthPayload?: boolean
}

export const ENDPOINTS: EndpointConfig[] = [
  {
    id: 'health',
    name: 'Health check',
    group: 'Infrastructure',
    method: 'GET',
    path: '/health_check/',
    expectedStatus: [200],
    description: 'ALB target-group health path. Served by Django without touching the database.',
    validateHealthPayload: true,
  },
  {
    id: 'swagger',
    name: 'Swagger docs',
    group: 'Infrastructure',
    method: 'GET',
    path: '/swagger/',
    expectedStatus: [200],
    description: 'Interactive OpenAPI documentation rendered by drf-yasg.',
  },
  {
    id: 'cocktails-only',
    name: 'List cocktails',
    group: 'Cocktails',
    method: 'GET',
    path: '/api/cocktails-only/',
    expectedStatus: [200],
    description: 'Full cocktail list from PostgreSQL on RDS.',
  },
  {
    id: 'search-cocktail',
    name: 'Search by name',
    group: 'Cocktails',
    method: 'GET',
    path: '/api/search/cocktail/?name=margarita',
    expectedStatus: [200, 404],
    description: 'Name search. A 404 means the app answered but found no match.',
  },
  {
    id: 'search-letter',
    name: 'Browse by first letter',
    group: 'Cocktails',
    method: 'GET',
    path: '/api/search/letter/?letter=m',
    expectedStatus: [200, 404],
    description: 'Lists cocktails starting with a letter.',
  },
  {
    id: 'random-cocktail',
    name: 'Random cocktail',
    group: 'Cocktails',
    method: 'GET',
    path: '/api/random/cocktail/',
    expectedStatus: [200, 404],
    description: 'Returns a single random cocktail.',
  },
  {
    id: 'search-ingredient',
    name: 'Search ingredient',
    group: 'Ingredients',
    method: 'GET',
    path: '/api/search/ingredient/?name=vodka',
    expectedStatus: [200, 404],
    description: 'Ingredient lookup by name.',
  },
  {
    id: 'list-ingredients',
    name: 'List ingredients',
    group: 'Ingredients',
    method: 'GET',
    path: '/api/list/ingredients/',
    expectedStatus: [200],
    description: 'All known ingredients.',
  },
  {
    id: 'filter-alcoholic',
    name: 'Filter by alcoholic',
    group: 'Filters & lists',
    method: 'GET',
    path: '/api/filter/alcoholic/?alcoholic=Alcoholic',
    expectedStatus: [200, 404],
    description: 'Filters cocktails by alcohol content.',
  },
  {
    id: 'list-categories',
    name: 'List categories',
    group: 'Filters & lists',
    method: 'GET',
    path: '/api/list/categories/',
    expectedStatus: [200],
    description: 'Available drink categories.',
  },
  {
    id: 'list-glasses',
    name: 'List glasses',
    group: 'Filters & lists',
    method: 'GET',
    path: '/api/list/glasses/',
    expectedStatus: [200],
    description: 'Available glass types.',
  },
  {
    id: 'token',
    name: 'JWT token service',
    group: 'Authentication',
    method: 'GET',
    path: '/api/token/',
    expectedStatus: [405],
    description: 'Reachability probe only. GET returns 405 by design; tokens are issued via POST.',
  },
]
