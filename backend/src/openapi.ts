export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Encore Event Ticket Booking API',
    version: '1.0.0',
    description: 'REST API for event discovery, authentication, general-admission bookings and cancellations.',
  },
  servers: [{url: 'http://localhost:4000/api'}],
  tags: [
    {name: 'Authentication'}, {name: 'Events'}, {name: 'Bookings'}, {name: 'Health'},
  ],
  components: {
    securitySchemes: {
      bearerAuth: {type: 'http', scheme: 'bearer', bearerFormat: 'JWT'},
    },
    schemas: {
      Error: {type: 'object', properties: {error: {type: 'string'}, details: {type: 'array', items: {type: 'object'}}}},
      EventInput: {
        type: 'object', required: ['eventCode','name','venue','category','startsAt','pricePaise','availableSeats'],
        properties: {eventCode: {type: 'string'}, name: {type: 'string'}, venue: {type: 'string'}, category: {type: 'string'}, description: {type: 'string'}, startsAt: {type: 'string', format: 'date-time'}, pricePaise: {type: 'integer', minimum: 0}, availableSeats: {type: 'integer', minimum: 0}},
      },
      EventPatch: {type: 'object', properties: {eventCode: {type: 'string'}, name: {type: 'string'}, venue: {type: 'string'}, category: {type: 'string'}, description: {type: 'string'}, startsAt: {type: 'string', format: 'date-time'}, pricePaise: {type: 'integer', minimum: 0}, availableSeats: {type: 'integer', minimum: 0}}},
      Event: {
        type: 'object', required: ['id','eventCode','name','venue','category','startsAt','pricePaise','availableSeats'],
        properties: {
          id: {type: 'string', format: 'uuid'}, eventCode: {type: 'string'}, name: {type: 'string'},
          venue: {type: 'string'}, category: {type: 'string'}, description: {type: 'string'},
          startsAt: {type: 'string', format: 'date-time'}, pricePaise: {type: 'integer', minimum: 0},
          availableSeats: {type: 'integer', minimum: 0}, totalSeats: {type: 'integer', minimum: 0},
        },
      },
      Booking: {
        type: 'object', properties: {
          id: {type: 'string', format: 'uuid'}, tickets: {type: 'integer', minimum: 1, maximum: 10},
          unitPricePaise: {type: 'integer'}, totalPaise: {type: 'integer'},
          status: {type: 'string', enum: ['CONFIRMED','CANCELLED']}, createdAt: {type: 'string', format: 'date-time'},
        },
      },
    },
  },
  paths: {
    '/health': {get: {tags: ['Health'], summary: 'Liveness check', responses: {'200': {description: 'API process is alive'}}}},
    '/ready': {get: {tags: ['Health'], summary: 'Readiness check including PostgreSQL', responses: {'200': {description: 'Ready'}, '503': {description: 'Database unavailable'}}}},
    '/auth/register': {post: {tags: ['Authentication'], summary: 'Register a user', requestBody: {required: true, content: {'application/json': {schema: {type: 'object', required: ['name','email','password'], properties: {name: {type: 'string', minLength: 2}, email: {type: 'string', format: 'email'}, password: {type: 'string', minLength: 8, maxLength: 72}}}}}}, responses: {'201': {description: 'User and access token'}, '400': {description: 'Validation error'}, '409': {description: 'Email already exists'}}}},
    '/auth/login': {post: {tags: ['Authentication'], summary: 'Login', requestBody: {required: true, content: {'application/json': {schema: {type: 'object', required: ['email','password'], properties: {email: {type: 'string', format: 'email'}, password: {type: 'string'}}}}}}, responses: {'200': {description: 'User and access token'}, '401': {description: 'Invalid credentials'}}}},
    '/events': {
      get: {tags: ['Events'], summary: 'List upcoming events', responses: {'200': {description: 'Upcoming event list'}}},
      post: {tags: ['Events'], summary: 'Create event (admin)', security: [{bearerAuth: []}], requestBody: {required: true, content: {'application/json': {schema: {$ref: '#/components/schemas/EventInput'}}}}, responses: {'201': {description: 'Created'}, '403': {description: 'Admin only'}}},
    },
    '/events/search': {get: {tags: ['Events'], summary: 'Search upcoming events', parameters: [
      {name: 'q', in: 'query', schema: {type: 'string'}}, {name: 'category', in: 'query', schema: {type: 'string'}},
      {name: 'from', in: 'query', schema: {type: 'string', format: 'date-time'}}, {name: 'to', in: 'query', schema: {type: 'string', format: 'date-time'}},
      {name: 'minPrice', in: 'query', schema: {type: 'integer', minimum: 0}, description: 'Paise'}, {name: 'maxPrice', in: 'query', schema: {type: 'integer', minimum: 0}, description: 'Paise'},
    ], responses: {'200': {description: 'Matching events'}, '400': {description: 'Invalid filter'}}}},
    '/events/{id}': {
      get: {tags: ['Events'], summary: 'Get event details', parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], responses: {'200': {description: 'Event details'}, '404': {description: 'Not found'}}},
      put: {tags: ['Events'], summary: 'Update event (admin)', security: [{bearerAuth: []}], parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], requestBody: {content: {'application/json': {schema: {$ref: '#/components/schemas/EventPatch'}}}}, responses: {'200': {description: 'Updated'}, '403': {description: 'Admin only'}}},
      delete: {tags: ['Events'], summary: 'Delete event (admin)', security: [{bearerAuth: []}], parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], responses: {'204': {description: 'Deleted'}, '409': {description: 'Event has booking history'}}},
    },
    '/events/{id}/add-seats': {post: {tags: ['Events'], summary: 'Add event inventory (admin)', security: [{bearerAuth: []}], parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], requestBody: {required: true, content: {'application/json': {schema: {type: 'object', required: ['seats'], properties: {seats: {type: 'integer', minimum: 1}}}}}}, responses: {'200': {description: 'Inventory updated'}, '403': {description: 'Admin only'}}}},
    '/events/{id}/book': {post: {tags: ['Bookings'], summary: 'Book 1–10 tickets', security: [{bearerAuth: []}], parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}, {name: 'Idempotency-Key', in: 'header', required: true, schema: {type: 'string', minLength: 8, maxLength: 128}}], requestBody: {required: true, content: {'application/json': {schema: {type: 'object', required: ['tickets'], properties: {tickets: {type: 'integer', minimum: 1, maximum: 10}}}}}}, responses: {'201': {description: 'Booking confirmed'}, '409': {description: 'Insufficient inventory or conflict'}}}},
    '/bookings/me': {get: {tags: ['Bookings'], summary: 'List current user bookings', security: [{bearerAuth: []}], responses: {'200': {description: 'Booking history'}}}},
    '/bookings/{id}/cancel': {post: {tags: ['Bookings'], summary: 'Cancel an owned booking', security: [{bearerAuth: []}], parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}, {name: 'Idempotency-Key', in: 'header', required: true, schema: {type: 'string', minLength: 8, maxLength: 128}}], responses: {'200': {description: 'Cancelled'}, '403': {description: 'Not booking owner'}, '409': {description: 'Already cancelled'}}}},
  },
} as const;
