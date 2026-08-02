'use strict';

const swaggerJsdoc = require('swagger-jsdoc');

const spec = swaggerJsdoc({
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'SetBy API',
      version: '1.0.0',
      description:
        'SetBy — Financial Goal Savings App · Phase 1 MVP Backend\n\n' +
        '**Authentication**: Protected endpoints require `Authorization: Bearer <access_token>`.\n\n' +
        '**Idempotency**: Endpoints marked with 🔁 accept an `Idempotency-Key` header ' +
        '(UUID) to safely retry requests without duplicate side-effects.',
    },
    servers: [{ url: '/api/v1', description: 'Current server' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        // ── Auth ────────────────────────────────────────────────────────────
        SignupRequest: {
          type: 'object',
          required: ['first_name', 'last_name', 'phone_e164', 'email', 'password', 'confirm_password'],
          properties: {
            first_name: { type: 'string', minLength: 2, maxLength: 100, example: 'Rahul' },
            last_name: { type: 'string', minLength: 2, maxLength: 100, example: 'Sharma' },
            phone_e164: { type: 'string', example: '+919876543210' },
            email: { type: 'string', format: 'email', example: 'rahul@example.com' },
            password: { type: 'string', minLength: 12, example: 'Str0ng!Pass#2024' },
            confirm_password: { type: 'string', example: 'Str0ng!Pass#2024' },
          },
        },
        SignupResponse: {
          type: 'object',
          properties: {
            user_id: { type: 'string', format: 'uuid' },
            email: { type: 'string', format: 'email' },
            phone_e164: { type: 'string' },
            email_verified: { type: 'boolean' },
            created_at: { type: 'string', format: 'date-time' },
          },
        },
        OtpSendRequest: {
          type: 'object',
          required: ['phone_e164'],
          properties: {
            phone_e164: { type: 'string', example: '+919876543210' },
          },
        },
        OtpSendResponse: {
          type: 'object',
          properties: {
            phone_e164: { type: 'string' },
            expires_in: { type: 'integer', description: 'Seconds until OTP expires' },
          },
        },
        OtpVerifyRequest: {
          type: 'object',
          required: ['phone_e164', 'otp'],
          properties: {
            phone_e164: { type: 'string', example: '+919876543210' },
            otp: { type: 'string', pattern: '^[0-9]{6}$', example: '123456' },
            device_fingerprint: { type: 'string' },
          },
        },
        LoginRequest: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email', example: 'rahul@example.com' },
            password: { type: 'string', example: 'Str0ng!Pass#2024' },
            device_fingerprint: { type: 'string' },
          },
        },
        RefreshRequest: {
          type: 'object',
          required: ['refresh_token'],
          properties: {
            refresh_token: { type: 'string', format: 'uuid' },
          },
        },
        TokenResponse: {
          type: 'object',
          properties: {
            access_token: { type: 'string' },
            refresh_token: { type: 'string', format: 'uuid' },
            token_type: { type: 'string', enum: ['Bearer'] },
            expires_in: { type: 'integer', example: 3600 },
            user: {
              type: 'object',
              properties: {
                id: { type: 'string', format: 'uuid' },
                first_name: { type: 'string' },
                last_name: { type: 'string' },
                email: { type: 'string', format: 'email' },
                phone_e164: { type: 'string' },
              },
            },
          },
        },
        // ── Users ───────────────────────────────────────────────────────────
        UserProfile: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            first_name: { type: 'string' },
            last_name: { type: 'string' },
            email: { type: 'string', format: 'email' },
            phone_e164: { type: 'string' },
            email_verified: { type: 'boolean' },
            phone_verified: { type: 'boolean' },
            created_at: { type: 'string', format: 'date-time' },
            updated_at: { type: 'string', format: 'date-time' },
          },
        },
        UpdateUserRequest: {
          type: 'object',
          properties: {
            first_name: { type: 'string', minLength: 2, maxLength: 100 },
            last_name: { type: 'string', minLength: 2, maxLength: 100 },
          },
        },
        // ── Goals ───────────────────────────────────────────────────────────
        GoalType: {
          type: 'string',
          enum: ['emergency', 'gadget', 'travel', 'education', 'vehicle', 'custom'],
        },
        GoalStatus: {
          type: 'string',
          enum: ['pending_payment', 'active', 'paused', 'completed', 'overdue'],
        },
        EmiItem: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            due_date: { type: 'string', format: 'date' },
            amount_minor: { type: 'integer', description: 'Amount in minor currency units (paise)' },
            status: { type: 'string', enum: ['pending', 'completed'] },
            marked_at: { type: 'string', format: 'date-time', nullable: true },
            marked_via: { type: 'string', enum: ['app', 'notification', 'auto'], nullable: true },
          },
        },
        Goal: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            name: { type: 'string' },
            type: { $ref: '#/components/schemas/GoalType' },
            status: { $ref: '#/components/schemas/GoalStatus' },
            target_amount_minor: { type: 'integer' },
            target_currency: { type: 'string', example: 'INR' },
            saved_amount_minor: { type: 'integer' },
            emi_amount_minor: { type: 'integer' },
            emi_interval_days: { type: 'integer', description: 'Days between each EMI payment' },
            start_date: { type: 'string', format: 'date' },
            end_date: { type: 'string', format: 'date' },
            duration_days: { type: 'integer' },
            progress_pct: { type: 'number', minimum: 0, maximum: 100 },
            paused_at: { type: 'string', format: 'date-time', nullable: true },
            completed_at: { type: 'string', format: 'date-time', nullable: true },
            created_at: { type: 'string', format: 'date-time' },
            updated_at: { type: 'string', format: 'date-time' },
            // Fields present on create response (pending_payment goals)
            first_emi: { $ref: '#/components/schemas/FirstEmiSummary', nullable: true },
            // Fields present on getOne response
            next_emi: { $ref: '#/components/schemas/EmiItem', nullable: true, description: 'Next upcoming pending EMI' },
            overdue_emis: { type: 'array', items: { $ref: '#/components/schemas/EmiItem' }, description: 'Past-due pending/missed EMIs' },
            emi_schedule: { type: 'array', items: { $ref: '#/components/schemas/EmiItem' } },
            emi_transactions: { type: 'array', items: { $ref: '#/components/schemas/EmiTransaction' } },
          },
        },
        CreateGoalRequest: {
          type: 'object',
          required: ['name', 'type', 'target_amount_minor', 'duration_days', 'emi_interval_days'],
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 60, example: 'Emergency Fund' },
            type: { $ref: '#/components/schemas/GoalType' },
            target_amount_minor: { type: 'integer', minimum: 1, example: 500000, description: 'Amount in paise (₹5000 = 500000)' },
            target_currency: { type: 'string', minLength: 3, maxLength: 3, example: 'INR' },
            duration_days: { type: 'integer', minimum: 7, maximum: 1095, example: 180 },
            emi_interval_days: {
              type: 'integer',
              minimum: 1,
              example: 30,
              description: 'Days between each EMI payment. Must be less than duration_days.',
            },
            start_date: { type: 'string', format: 'date', example: '2024-01-01' },
          },
        },
        UpdateGoalRequest: {
          type: 'object',
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 60 },
            target_amount_minor: { type: 'integer', minimum: 1 },
            duration_days: { type: 'integer', minimum: 7, maximum: 1095 },
            emi_interval_days: { type: 'integer', minimum: 1, description: 'Days between each EMI payment' },
          },
        },
        PauseGoalRequest: {
          type: 'object',
          properties: {
            reason: { type: 'string', maxLength: 255 },
          },
        },
        MarkEmiRequest: {
          type: 'object',
          properties: {
            marked_via: { type: 'string', enum: ['app', 'notification', 'auto'], default: 'app' },
          },
        },
        MarkEmiResponse: {
          type: 'object',
          properties: {
            emi_id: { type: 'string', format: 'uuid' },
            status: { type: 'string', enum: ['completed'] },
            marked_at: { type: 'string', format: 'date-time' },
            marked_via: { type: 'string' },
            saved_amount_minor: { type: 'integer' },
            progress_pct: { type: 'number' },
            goal_status: { $ref: '#/components/schemas/GoalStatus' },
          },
        },
        EmiTransaction: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            emi_schedule_id: { type: 'string', format: 'uuid', nullable: true },
            amount_minor: { type: 'integer', description: 'Amount paid in minor currency units (paise)' },
            currency: { type: 'string', example: 'INR' },
            status: { type: 'string', enum: ['pending', 'completed', 'failed', 'refunded'] },
            payment_method: { type: 'string', nullable: true, example: 'upi', description: 'Populated after payment gateway integration' },
            payment_ref: { type: 'string', nullable: true, description: 'Gateway transaction / order ID' },
            paid_at: { type: 'string', format: 'date-time' },
            created_at: { type: 'string', format: 'date-time' },
          },
        },
        FirstEmiSummary: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            due_date: { type: 'string', format: 'date' },
            amount_minor: { type: 'integer' },
          },
        },
        ConfirmFirstPaymentRequest: {
          type: 'object',
          properties: {
            payment_method: { type: 'string', maxLength: 50, description: 'Payment method (future use)' },
            payment_ref: { type: 'string', description: 'Gateway reference (future use)' },
          },
        },
        PaginationMeta: {
          type: 'object',
          properties: {
            cursor: { type: 'string', nullable: true },
            has_more: { type: 'boolean' },
            count: { type: 'integer' },
          },
        },
        // ── Audit ───────────────────────────────────────────────────────────
        AuditLog: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            user_id: { type: 'string', format: 'uuid' },
            actor_display: { type: 'string' },
            action: {
              type: 'string',
              example: 'goal.created',
              description:
                'One of: user.signup, user.login, user.updated, goal.created, goal.updated, ' +
                'goal.paused, goal.resumed, goal.deleted, goal.completed, emi.completed',
            },
            target_type: { type: 'string', enum: ['user', 'goal', 'emi'] },
            target_id: { type: 'string', format: 'uuid' },
            goal_id: { type: 'string', format: 'uuid', nullable: true },
            metadata: { type: 'object' },
            ip_hash: { type: 'string', nullable: true },
            created_at: { type: 'string', format: 'date-time' },
          },
        },
        // ── Preferences ─────────────────────────────────────────────────────
        NotificationPreferences: {
          type: 'object',
          properties: {
            email_enabled:        { type: 'boolean', description: 'Master switch for all email notifications' },
            push_enabled:         { type: 'boolean', description: 'Master switch for all push notifications' },
            email_emi_reminder:   { type: 'boolean', description: 'Email before an EMI is due' },
            email_emi_missed:     { type: 'boolean', description: 'Email when an EMI is missed' },
            email_goal_completed: { type: 'boolean', description: 'Email when a goal is completed' },
            push_emi_reminder:    { type: 'boolean', description: 'Push notification before an EMI is due' },
            push_emi_missed:      { type: 'boolean', description: 'Push notification when an EMI is missed' },
            push_goal_completed:  { type: 'boolean', description: 'Push notification when a goal is completed' },
            updated_at: { type: 'string', format: 'date-time', nullable: true },
          },
        },
        UpdatePreferencesRequest: {
          type: 'object',
          description: 'At least one field must be provided. All fields are optional booleans.',
          properties: {
            email_enabled:        { type: 'boolean' },
            push_enabled:         { type: 'boolean' },
            email_emi_reminder:   { type: 'boolean' },
            email_emi_missed:     { type: 'boolean' },
            email_goal_completed: { type: 'boolean' },
            push_emi_reminder:    { type: 'boolean' },
            push_emi_missed:      { type: 'boolean' },
            push_goal_completed:  { type: 'boolean' },
          },
        },
        // ── Errors ──────────────────────────────────────────────────────────
        ErrorResponse: {
          type: 'object',
          properties: {
            error: {
              type: 'object',
              properties: {
                code: { type: 'string', example: 'VALIDATION_FAILED' },
                message: { type: 'string' },
                details: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      field: { type: 'string' },
                      issue: { type: 'string' },
                    },
                  },
                },
                request_id: { type: 'string', format: 'uuid' },
              },
            },
          },
        },
      },
      responses: {
        Unauthorized: {
          description: 'Missing or invalid Bearer token',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
        },
        NotFound: {
          description: 'Resource not found',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
        },
        ValidationFailed: {
          description: 'Request body failed validation',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
        },
        RateLimited: {
          description: 'Too many requests — check Retry-After header',
          headers: {
            'Retry-After': { schema: { type: 'integer' }, description: 'Seconds to wait before retrying' },
          },
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
        },
      },
    },
    paths: {
      // ── Health ─────────────────────────────────────────────────────────────
      '/health': {
        get: {
          tags: ['System'],
          summary: 'Health check',
          responses: {
            200: {
              description: 'Server is healthy',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      status: { type: 'string', enum: ['ok'] },
                      ts: { type: 'string', format: 'date-time' },
                    },
                  },
                },
              },
            },
          },
        },
      },

      // ── Auth ───────────────────────────────────────────────────────────────
      '/auth/signup': {
        post: {
          tags: ['Auth'],
          summary: 'Register a new user',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/SignupRequest' } } },
          },
          responses: {
            201: {
              description: 'User created',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/SignupResponse' } } },
            },
            400: { $ref: '#/components/responses/ValidationFailed' },
            409: { description: 'Email or phone already registered', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            429: { $ref: '#/components/responses/RateLimited' },
          },
        },
      },
      '/auth/otp/send': {
        post: {
          tags: ['Auth'],
          summary: 'Request an OTP via SMS',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/OtpSendRequest' } } },
          },
          responses: {
            200: {
              description: 'OTP sent',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/OtpSendResponse' } } },
            },
            400: { $ref: '#/components/responses/ValidationFailed' },
            429: { $ref: '#/components/responses/RateLimited' },
          },
        },
      },
      '/auth/otp/verify': {
        post: {
          tags: ['Auth'],
          summary: '🔁 Verify OTP and receive tokens',
          description: 'Idempotent — send the same `Idempotency-Key` to safely retry without generating duplicate tokens.',
          parameters: [
            { in: 'header', name: 'Idempotency-Key', schema: { type: 'string', format: 'uuid' }, description: 'UUID to deduplicate retries' },
          ],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/OtpVerifyRequest' } } },
          },
          responses: {
            200: { description: 'Tokens issued', content: { 'application/json': { schema: { $ref: '#/components/schemas/TokenResponse' } } } },
            400: { $ref: '#/components/responses/ValidationFailed' },
            401: { description: 'OTP invalid or expired', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            429: { $ref: '#/components/responses/RateLimited' },
          },
        },
      },
      '/auth/login': {
        post: {
          tags: ['Auth'],
          summary: 'Login with email and password',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } },
          },
          responses: {
            200: { description: 'Tokens issued', content: { 'application/json': { schema: { $ref: '#/components/schemas/TokenResponse' } } } },
            400: { $ref: '#/components/responses/ValidationFailed' },
            401: { description: 'Invalid credentials', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            429: { $ref: '#/components/responses/RateLimited' },
          },
        },
      },
      '/auth/refresh': {
        post: {
          tags: ['Auth'],
          summary: 'Refresh access token',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/RefreshRequest' } } },
          },
          responses: {
            200: { description: 'New tokens issued', content: { 'application/json': { schema: { $ref: '#/components/schemas/TokenResponse' } } } },
            400: { $ref: '#/components/responses/ValidationFailed' },
            401: { description: 'Refresh token invalid or expired', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
            429: { $ref: '#/components/responses/RateLimited' },
          },
        },
      },
      '/auth/logout': {
        post: {
          tags: ['Auth'],
          summary: 'Logout (invalidate refresh token)',
          security: [{ bearerAuth: [] }],
          responses: {
            204: { description: 'Logged out successfully' },
            401: { $ref: '#/components/responses/Unauthorized' },
          },
        },
      },

      // ── Users ──────────────────────────────────────────────────────────────
      '/users/me': {
        get: {
          tags: ['Users'],
          summary: 'Get current user profile',
          security: [{ bearerAuth: [] }],
          responses: {
            200: { description: 'User profile', content: { 'application/json': { schema: { $ref: '#/components/schemas/UserProfile' } } } },
            401: { $ref: '#/components/responses/Unauthorized' },
          },
        },
        patch: {
          tags: ['Users'],
          summary: 'Update current user profile',
          description: 'At least one field (`first_name` or `last_name`) must be provided.',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateUserRequest' } } },
          },
          responses: {
            200: { description: 'Updated profile', content: { 'application/json': { schema: { $ref: '#/components/schemas/UserProfile' } } } },
            400: { $ref: '#/components/responses/ValidationFailed' },
            401: { $ref: '#/components/responses/Unauthorized' },
          },
        },
      },

      // ── Notification Preferences ───────────────────────────────────────────
      '/users/me/preferences': {
        get: {
          tags: ['Preferences'],
          summary: 'Get notification preferences',
          description: 'Returns the current user\'s notification preferences. If no preferences have been saved yet, defaults (all enabled) are returned.',
          security: [{ bearerAuth: [] }],
          responses: {
            200: {
              description: 'Notification preferences',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/NotificationPreferences' } } },
            },
            401: { $ref: '#/components/responses/Unauthorized' },
          },
        },
        patch: {
          tags: ['Preferences'],
          summary: 'Save notification preferences',
          description: 'Upserts the user\'s notification preferences. Only the provided fields are updated; omitted fields keep their current value (or default if no row exists yet).',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdatePreferencesRequest' } } },
          },
          responses: {
            200: {
              description: 'Updated notification preferences',
              content: { 'application/json': { schema: { $ref: '#/components/schemas/NotificationPreferences' } } },
            },
            400: { $ref: '#/components/responses/ValidationFailed' },
            401: { $ref: '#/components/responses/Unauthorized' },
          },
        },
      },

      // ── Goals ──────────────────────────────────────────────────────────────
      '/goals': {
        get: {
          tags: ['Goals'],
          summary: 'List goals (cursor-paginated)',
          security: [{ bearerAuth: [] }],
          parameters: [
            { in: 'query', name: 'status', schema: { $ref: '#/components/schemas/GoalStatus' }, description: 'Filter by status' },
            { in: 'query', name: 'limit', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
            { in: 'query', name: 'cursor', schema: { type: 'string' }, description: 'Pagination cursor from previous response' },
          ],
          responses: {
            200: {
              description: 'Paginated goal list',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: { type: 'array', items: { $ref: '#/components/schemas/Goal' } },
                      meta: { $ref: '#/components/schemas/PaginationMeta' },
                    },
                  },
                },
              },
            },
            401: { $ref: '#/components/responses/Unauthorized' },
          },
        },
        post: {
          tags: ['Goals'],
          summary: '🔁 Create a new goal',
          description: 'Idempotent — provide an `Idempotency-Key` header to safely retry.',
          security: [{ bearerAuth: [] }],
          parameters: [
            { in: 'header', name: 'Idempotency-Key', schema: { type: 'string', format: 'uuid' }, description: 'UUID to deduplicate retries' },
          ],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateGoalRequest' } } },
          },
          responses: {
            201: { description: 'Goal created', content: { 'application/json': { schema: { $ref: '#/components/schemas/Goal' } } } },
            400: { $ref: '#/components/responses/ValidationFailed' },
            401: { $ref: '#/components/responses/Unauthorized' },
          },
        },
      },
      '/goals/{id}': {
        get: {
          tags: ['Goals'],
          summary: 'Get a goal by ID',
          security: [{ bearerAuth: [] }],
          parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: {
            200: { description: 'Goal with EMI schedule', content: { 'application/json': { schema: { $ref: '#/components/schemas/Goal' } } } },
            401: { $ref: '#/components/responses/Unauthorized' },
            404: { $ref: '#/components/responses/NotFound' },
          },
        },
        patch: {
          tags: ['Goals'],
          summary: 'Update a goal',
          description: 'At least one field must be provided.',
          security: [{ bearerAuth: [] }],
          parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateGoalRequest' } } },
          },
          responses: {
            200: { description: 'Updated goal', content: { 'application/json': { schema: { $ref: '#/components/schemas/Goal' } } } },
            400: { $ref: '#/components/responses/ValidationFailed' },
            401: { $ref: '#/components/responses/Unauthorized' },
            404: { $ref: '#/components/responses/NotFound' },
          },
        },
        delete: {
          tags: ['Goals'],
          summary: 'Delete a goal (soft delete)',
          security: [{ bearerAuth: [] }],
          parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: {
            204: { description: 'Goal deleted' },
            401: { $ref: '#/components/responses/Unauthorized' },
            404: { $ref: '#/components/responses/NotFound' },
          },
        },
      },
      '/goals/{id}/first-payment': {
        post: {
          tags: ['Goals'],
          summary: 'Confirm first EMI payment — activates the goal',
          description:
            'A goal starts in `pending_payment` status after creation. Call this endpoint ' +
            'to confirm the first EMI payment and move the goal to `active`. ' +
            '`payment_method` and `payment_ref` are optional today; they will be ' +
            'populated automatically once the payment gateway is integrated.',
          security: [{ bearerAuth: [] }],
          parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }],
          requestBody: {
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ConfirmFirstPaymentRequest' } } },
          },
          responses: {
            200: { description: 'Goal activated — full goal detail returned', content: { 'application/json': { schema: { $ref: '#/components/schemas/Goal' } } } },
            401: { $ref: '#/components/responses/Unauthorized' },
            404: { $ref: '#/components/responses/NotFound' },
            409: { description: 'Goal is not in pending_payment status', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          },
        },
      },
      '/goals/{id}/pause': {
        post: {
          tags: ['Goals'],
          summary: 'Pause a goal',
          security: [{ bearerAuth: [] }],
          parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }],
          requestBody: {
            content: { 'application/json': { schema: { $ref: '#/components/schemas/PauseGoalRequest' } } },
          },
          responses: {
            200: { description: 'Goal paused', content: { 'application/json': { schema: { $ref: '#/components/schemas/Goal' } } } },
            401: { $ref: '#/components/responses/Unauthorized' },
            404: { $ref: '#/components/responses/NotFound' },
            409: { description: 'Goal is not in an active state', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          },
        },
      },
      '/goals/{id}/resume': {
        post: {
          tags: ['Goals'],
          summary: 'Resume a paused goal',
          security: [{ bearerAuth: [] }],
          parameters: [{ in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: {
            200: { description: 'Goal resumed', content: { 'application/json': { schema: { $ref: '#/components/schemas/Goal' } } } },
            401: { $ref: '#/components/responses/Unauthorized' },
            404: { $ref: '#/components/responses/NotFound' },
            409: { description: 'Goal is not paused', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          },
        },
      },
      '/goals/{id}/emis/{emi_id}/complete': {
        post: {
          tags: ['Goals'],
          summary: '🔁 Mark an EMI instalment as completed',
          description: 'Idempotent — provide an `Idempotency-Key` header to safely retry.',
          security: [{ bearerAuth: [] }],
          parameters: [
            { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' }, description: 'Goal ID' },
            { in: 'path', name: 'emi_id', required: true, schema: { type: 'string', format: 'uuid' }, description: 'EMI instalment ID' },
            { in: 'header', name: 'Idempotency-Key', schema: { type: 'string', format: 'uuid' }, description: 'UUID to deduplicate retries' },
          ],
          requestBody: {
            content: { 'application/json': { schema: { $ref: '#/components/schemas/MarkEmiRequest' } } },
          },
          responses: {
            200: { description: 'EMI marked complete', content: { 'application/json': { schema: { $ref: '#/components/schemas/MarkEmiResponse' } } } },
            401: { $ref: '#/components/responses/Unauthorized' },
            404: { $ref: '#/components/responses/NotFound' },
            409: { description: 'EMI already completed', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          },
        },
      },

      // ── CMS / Content (public) ────────────────────────────────────────────
      '/content/{slug}': {
        get: {
          tags: ['Content'],
          summary: 'Fetch a CMS page by slug',
          description:
            'Returns a single CMS page. No authentication required.\n\n' +
            'Built-in slugs: `privacy-policy`, `about-us`.',
          parameters: [
            {
              in: 'path',
              name: 'slug',
              required: true,
              schema: { type: 'string', example: 'privacy-policy' },
              description: 'Page slug — e.g. `privacy-policy` or `about-us`',
            },
          ],
          responses: {
            200: {
              description: 'CMS page content',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      slug:       { type: 'string', example: 'privacy-policy' },
                      title:      { type: 'string', example: 'Privacy Policy' },
                      content:    { type: 'string' },
                      updated_at: { type: 'string', format: 'date-time' },
                    },
                  },
                },
              },
            },
            404: { $ref: '#/components/responses/NotFound' },
          },
        },
      },

      // ── FAQs (public) ─────────────────────────────────────────────────────
      '/faqs': {
        get: {
          tags: ['FAQs'],
          summary: 'List active FAQs',
          description: 'Returns all active FAQs sorted by `sort_order`. No authentication required.',
          responses: {
            200: {
              description: 'List of FAQs',
              content: {
                'application/json': {
                  schema: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id:         { type: 'string', format: 'uuid' },
                        question:   { type: 'string' },
                        answer:     { type: 'string' },
                        sort_order: { type: 'integer' },
                        created_at: { type: 'string', format: 'date-time' },
                        updated_at: { type: 'string', format: 'date-time' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },

      // ── Audit ──────────────────────────────────────────────────────────────
      '/audit': {
        get: {
          tags: ['Audit'],
          summary: 'List audit logs (cursor-paginated)',
          security: [{ bearerAuth: [] }],
          parameters: [
            { in: 'query', name: 'action', schema: { type: 'string' }, example: 'goal.created', description: 'Filter by action type' },
            { in: 'query', name: 'since', schema: { type: 'string', format: 'date-time' }, description: 'Return logs after this timestamp' },
            { in: 'query', name: 'limit', schema: { type: 'integer', minimum: 1, maximum: 100, default: 50 } },
            { in: 'query', name: 'cursor', schema: { type: 'string' }, description: 'Pagination cursor' },
          ],
          responses: {
            200: {
              description: 'Paginated audit log list',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: { type: 'array', items: { $ref: '#/components/schemas/AuditLog' } },
                      meta: { $ref: '#/components/schemas/PaginationMeta' },
                    },
                  },
                },
              },
            },
            401: { $ref: '#/components/responses/Unauthorized' },
          },
        },
      },

      // ── Webhooks ───────────────────────────────────────────────────────────
      '/webhooks/sendgrid': {
        post: {
          tags: ['Webhooks'],
          summary: 'SendGrid email delivery callback',
          description: 'Called by SendGrid to report email delivery events. No Bearer auth — verify via SendGrid signature.',
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  oneOf: [
                    { type: 'object' },
                    { type: 'array', items: { type: 'object' } },
                  ],
                  description: 'SendGrid event payload',
                },
              },
            },
          },
          responses: {
            200: { description: 'Acknowledged', content: { 'application/json': { schema: { type: 'object', properties: { received: { type: 'boolean' } } } } } },
          },
        },
      },
      '/webhooks/msg91': {
        post: {
          tags: ['Webhooks'],
          summary: 'MSG91 SMS delivery callback',
          description: 'Called by MSG91 to report SMS delivery status.',
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    msgid: { type: 'string' },
                    status: { type: 'string', example: 'DELIVRD' },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: 'Acknowledged', content: { 'application/json': { schema: { type: 'object', properties: { received: { type: 'boolean' } } } } } },
          },
        },
      },
      '/webhooks/expo-push': {
        post: {
          tags: ['Webhooks'],
          summary: 'Expo push notification delivery callback',
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    data: {
                      type: 'object',
                      additionalProperties: {
                        type: 'object',
                        properties: {
                          status: { type: 'string', enum: ['ok', 'error'] },
                          message: { type: 'string' },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: 'Acknowledged', content: { 'application/json': { schema: { type: 'object', properties: { received: { type: 'boolean' } } } } } },
          },
        },
      },
    },
  },
  apis: [], // all definitions are inline above
});

module.exports = spec;
