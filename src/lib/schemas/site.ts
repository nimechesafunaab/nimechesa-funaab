import { z } from "zod";
import {
  lecturerRanks,
  type Department,
  type Exco,
  type Graduate,
  type Lecturer,
  type PostMeta,
  type Project,
} from "@/types/site";

const text = (max: number) => z.string().trim().min(1).max(max);
const photo = z
  .string()
  .regex(/^\/images\/.+\.(jpe?g|png|webp|avif)$/, "Photos are paths under /public/images")
  .optional();
const year = z.number().int().min(1990).max(2100);
const sample = z.boolean().optional();

export const lecturerSchema = z.object({
  name: text(80),
  rank: z.enum(lecturerRanks),
  citation: text(400),
  photo,
  sample,
}) satisfies z.ZodType<Lecturer>;

export const excoSchema = z.object({ name: text(80), position: text(60), photo, sample }) satisfies z.ZodType<Exco>;

export const graduateSchema = z.object({
  name: text(80),
  set: year,
  role: text(160),
  photo,
  sample,
}) satisfies z.ZodType<Graduate>;

export const projectSchema = z.object({
  title: text(200),
  student: text(160),
  supervisor: text(80),
  year,
  abstract: text(2000),
  sample,
}) satisfies z.ZodType<Project>;

export const postMetaSchema = z.object({
  title: text(120),
  author: text(80),
  date: z.iso.date(),
  excerpt: text(280),
  cover: photo,
  sample,
}) satisfies z.ZodType<PostMeta>;

export const departmentSchema = z.object({
  association: text(60),
  department: text(80),
  college: text(80),
  university: text(120),
  address: text(200),
  email: z.email(),
  phone: text(40).optional(),
  libraryUrl: z.url({ protocol: /^https$/ }),
  excoSession: z.string().regex(/^\d{4}\/\d{4}$/),
  about: z.object({ department: z.array(text(1200)).min(1), association: z.array(text(1200)).min(1) }),
}) satisfies z.ZodType<Department>;
