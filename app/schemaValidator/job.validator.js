const Joi = require("joi");

// Schema for validating job creation
exports.createJobSchemaSV = Joi.object({
  name: Joi.string().trim().required().min(1).max(255).messages({
    "string.empty": "Job name is required",
    "any.required": "Job name is required",
  }),
  description: Joi.string().trim().allow("").optional(),
  type: Joi.string().valid("http_request", "custom").default("http_request"),
  status: Joi.string()
    .valid("active", "paused", "stopped")
    .default("active")
    .optional(),
  pausedUntil: Joi.date().iso().allow(null).optional(),
  // HTTP Request configuration
  httpConfig: Joi.when("type", {
    is: "http_request",
    then: Joi.object({
      method: Joi.string()
        .valid("GET", "POST", "PUT", "PATCH", "DELETE")
        .required()
        .messages({
          "any.required": "HTTP method is required for http_request type",
        }),
      url: Joi.string().uri().required().messages({
        "string.uri": "Must be a valid URL",
        "any.required": "URL is required for http_request type",
      }),
      headers: Joi.object().pattern(Joi.string(), Joi.string()).optional(),
      data: Joi.any().optional(),
    }).required(),
    otherwise: Joi.forbidden(),
  }),
  // Schedule configuration
  schedule: Joi.object({
    type: Joi.string()
      .valid("cron", "interval", "immediate")
      .required()
      .messages({
        "any.required": "Schedule type is required",
      }),
    pattern: Joi.when("type", {
      is: "cron",
      then: Joi.string().required().messages({
        "any.required": "Cron pattern is required when schedule type is cron",
      }),
      otherwise: Joi.forbidden(),
    }),
    interval: Joi.when("type", {
      is: "interval",
      then: Joi.number().integer().min(1000).required().messages({
        "any.required": "Interval is required when schedule type is interval",
        "number.min": "Interval must be at least 1000ms (1 second)",
      }),
      otherwise: Joi.forbidden(),
    }),
  }).required(),
  // Retry configuration
  retry: Joi.object({
    attempts: Joi.number().integer().min(0).max(10).default(3),
    backoff: Joi.object({
      type: Joi.string().valid("fixed", "exponential").default("exponential"),
      delay: Joi.number().integer().min(100).default(1000),
    }).default(),
  }).default(),
  // Job options
  priority: Joi.number().integer().min(0).max(100).default(0),
  timeout: Joi.number().integer().min(1000).max(300000).default(30000),
  removeOnComplete: Joi.boolean().default(false),
  removeOnFail: Joi.boolean().default(false),
  createdBy: Joi.string().optional(),
});

// Schema for validating job update
exports.updateJobSchemaSV = Joi.object({
  name: Joi.string().trim().min(1).max(255).optional(),
  description: Joi.string().trim().allow("").optional(),
  status: Joi.string()
    .valid("active", "paused", "stopped", "paused_until")
    .optional(),
  pausedUntil: Joi.when("status", {
    is: "paused_until",
    then: Joi.date().iso().greater("now").required().messages({
      "any.required": "pausedUntil date is required when status is paused_until",
      "date.greater": "pausedUntil must be a future date",
    }),
    otherwise: Joi.date().iso().allow(null).optional(),
  }),
  httpConfig: Joi.object({
    method: Joi.string().valid("GET", "POST", "PUT", "PATCH", "DELETE"),
    url: Joi.string().uri(),
    headers: Joi.object().pattern(Joi.string(), Joi.string()),
    data: Joi.any(),
  }).optional(),
  schedule: Joi.object({
    type: Joi.string().valid("cron", "interval", "immediate"),
    pattern: Joi.when("type", {
      is: "cron",
      then: Joi.string().required(),
      otherwise: Joi.forbidden(),
    }),
    interval: Joi.when("type", {
      is: "interval",
      then: Joi.number().integer().min(1000).required(),
      otherwise: Joi.forbidden(),
    }),
  }).optional(),
  retry: Joi.object({
    attempts: Joi.number().integer().min(0).max(10),
    backoff: Joi.object({
      type: Joi.string().valid("fixed", "exponential"),
      delay: Joi.number().integer().min(100),
    }),
  }).optional(),
  priority: Joi.number().integer().min(0).max(100).optional(),
  timeout: Joi.number().integer().min(1000).max(300000).optional(),
  removeOnComplete: Joi.boolean().optional(),
  removeOnFail: Joi.boolean().optional(),
  updatedBy: Joi.string().optional(),
}).min(1);

// Schema for job control actions (pause, resume, stop)
exports.jobControlSchemaSV = Joi.object({
  action: Joi.string()
    .valid("pause", "resume", "stop", "pause_until")
    .required()
    .messages({
      "any.required": "Action is required",
    }),
  pausedUntil: Joi.when("action", {
    is: "pause_until",
    then: Joi.date().iso().greater("now").required().messages({
      "any.required": "pausedUntil date is required for pause_until action",
      "date.greater": "pausedUntil must be a future date",
    }),
    otherwise: Joi.forbidden(),
  }),
});

// Schema for job history query
exports.jobHistoryQuerySchemaSV = Joi.object({
  status: Joi.string()
    .valid("pending", "running", "success", "failed", "timeout")
    .optional(),
  startDate: Joi.date().iso().optional(),
  endDate: Joi.date().iso().min(Joi.ref("startDate")).optional(),
  limit: Joi.number().integer().min(1).max(100).default(20),
  page: Joi.number().integer().min(1).default(1),
});

// Schema for job list query
exports.jobListQuerySchemaSV = Joi.object({
  status: Joi.string()
    .valid("active", "paused", "stopped", "paused_until")
    .optional(),
  type: Joi.string().valid("http_request", "custom").optional(),
  search: Joi.string().trim().optional(),
  limit: Joi.number().integer().min(1).max(100).default(20),
  page: Joi.number().integer().min(1).default(1),
  sortBy: Joi.string()
    .valid("createdAt", "updatedAt", "name", "nextRunAt")
    .default("createdAt"),
  sortOrder: Joi.string().valid("asc", "desc").default("desc"),
});

