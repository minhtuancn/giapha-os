import { z } from 'zod';

// Event types
export const eventTypeEnum = z.enum([
  'birthday',
  'death_anniversary',
  'custom_event',
  'family_gathering',
  'ceremony',
  'milestone',
]);

// Request schemas
export const createEventSchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().max(1000).optional(),
  event_date: z.coerce.date(),
  event_type: eventTypeEnum,
  person_id: z.string().cuid().optional(), // null for family events
  branch_id: z.string().cuid().optional(), // required for creation
});

export const updateEventSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  description: z.string().max(1000).optional(),
  event_date: z.coerce.date().optional(),
  event_type: eventTypeEnum.optional(),
});

// Query schemas
export const listEventsQuerySchema = z.object({
  person_id: z.string().cuid().optional(),
  event_type: eventTypeEnum.optional(),
  from_date: z.coerce.date().optional(),
  to_date: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// Response schemas
export const eventResponseSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  event_date: z.date(),
  event_type: z.string(),
  person_id: z.string().nullable(),
  family_id: z.string().nullable(),
  branch_id: z.string().nullable(),
  created_by: z.string().optional(),
  created_at: z.date(),
  updated_at: z.date().optional(),
});

export const eventListResponseSchema = z.object({
  events: z.array(eventResponseSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  hasMore: z.boolean(),
});

// Types
export type CreateEventRequest = z.infer<typeof createEventSchema>;
export type UpdateEventRequest = z.infer<typeof updateEventSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
export type EventResponse = z.infer<typeof eventResponseSchema>;
export type EventListResponse = z.infer<typeof eventListResponseSchema>;
export type EventType = z.infer<typeof eventTypeEnum>;
