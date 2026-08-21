import { createSwaggerSpec } from "next-swagger-doc";

export const getApiDocs = async () => {
  const spec = createSwaggerSpec({
    apiFolder: "app/api",
    definition: {
      openapi: "3.0.0",
      info: {
        title: "Gia Tộc Số API",
        version: "2.2.0",
        description:
          "API cho hệ thống quản lý gia phả Việt Nam — quản lý thành viên, quan hệ, mộ phần, sự kiện, bot Telegram/Zalo, và tích hợp AI.",
      },
      servers: [
        { url: "https://giapha.os", description: "Production" },
        { url: "http://localhost:3000", description: "Development" },
      ],
      components: {
        schemas: {
          Person: {
            type: "object",
            properties: {
              id: { type: "string", format: "uuid" },
              full_name: { type: "string" },
              gender: { type: "string", enum: ["male", "female", "other"] },
              birth_year: { type: "integer", nullable: true },
              birth_month: { type: "integer", nullable: true },
              birth_day: { type: "integer", nullable: true },
              is_deceased: { type: "boolean" },
              death_year: { type: "integer", nullable: true },
              death_month: { type: "integer", nullable: true },
              death_day: { type: "integer", nullable: true },
              generation: { type: "integer", nullable: true },
              birth_order: { type: "integer", nullable: true },
              family_id: { type: "string", format: "uuid" },
              avatar_url: { type: "string", nullable: true },
              created_at: { type: "string", format: "date-time" },
              updated_at: { type: "string", format: "date-time" },
            },
          },
          CreatePerson: {
            type: "object",
            required: ["full_name", "gender", "family_id"],
            properties: {
              full_name: { type: "string", description: "Họ và tên" },
              gender: { type: "string", enum: ["male", "female", "other"] },
              family_id: { type: "string", format: "uuid" },
              birth_year: { type: "integer" },
              birth_month: { type: "integer" },
              birth_day: { type: "integer" },
              is_deceased: { type: "boolean", default: false },
              generation: { type: "integer" },
              birth_order: { type: "integer" },
            },
          },
        },
        securitySchemes: {
          bearerAuth: {
            type: "http",
            scheme: "bearer",
            bearerFormat: "JWT",
          },
          apiKey: {
            type: "apiKey",
            in: "header",
            name: "x-api-key",
          },
        },
      },
      security: [{ bearerAuth: [] }],
    },
  });
  return spec;
};
