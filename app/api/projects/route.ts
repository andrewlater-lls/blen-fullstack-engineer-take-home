import { db } from "@/lib/db";
import { projects, tasks } from "@/lib/schema";
import { count, desc, eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

/**
 * GET /api/projects
 *
 * Returns a list of all projects, ordered by creation date (newest first).
 *
 * Query parameters:
 *   - status (optional): Filter by project status ("active" | "completed" | "archived")
 *   - includeTasks (optional): When "true", include taskCount and completedTaskCount
 *
 * Response: Project[] (with optional taskCount and completedTaskCount fields)
 *
 * Drizzle hints:
 *   - Use `db.select()` from the projects table
 *   - For task counts, use `db.select({ ... count(tasks.id) ... })` with left join and groupBy
 *   - Use `eq()` for filtering, `desc()` for ordering
 */
export async function GET(_request: NextRequest) {
const { searchParams } = new URL(_request.url);
  const status = searchParams.get("status");
  const includeTasks = searchParams.get("includeTasks") === "true";

  if (includeTasks) {
    const query = db
      .select({
        id: projects.id,
        name: projects.name,
        description: projects.description,
        status: projects.status,
        createdAt: projects.createdAt,
        updatedAt: projects.updatedAt,
        taskCount: sql<number>`count(${tasks.id})`,
        completedTaskCount: sql<number>`count(case when ${tasks.status} = 'completed' then 1 end)`,
      })
      .from(projects)
      .leftJoin(tasks, eq(tasks.projectId, projects.id))
      .groupBy(projects.id)
      .orderBy(desc(projects.createdAt));

    const rows = status
      ? await query.where(eq(projects.status, status as "active" | "completed" | "archived"))
      : await query;

    return NextResponse.json(
      rows.map((row) => ({
        ...row,
        taskCount: Number(row.taskCount),
        completedTaskCount: Number(row.completedTaskCount),
      })),
    );
  }

  const rows = status
    ? await db
        .select()
        .from(projects)
        .where(eq(projects.status, status as "active" | "completed" | "archived"))
        .orderBy(desc(projects.createdAt))
    : await db.select().from(projects).orderBy(desc(projects.createdAt));

  return NextResponse.json(rows);
}
/**
 * POST /api/projects
 *
 * Creates a new project.
 *
 * Request body:
 *   - name (required): Unique project name — return 400 if missing, 409 if duplicate
 *   - description (optional): Project description
 *   - status (optional): Defaults to "active"
 *
 * Response: 201 with the created Project
 *
 * Drizzle hints:
 *   - Use `db.insert(projects).values({ ... }).returning()`
 *   - Catch unique constraint violations (error code "23505") and return 409
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const name =
      typeof body?.name === "string" ? body.name.trim() : "";
    const description =
      typeof body?.description === "string" ? body.description : null;
    const status =
      body?.status === "active" ||
      body?.status === "completed" ||
      body?.status === "archived"
        ? body.status
        : "active";

    if (!name) {
      return NextResponse.json(
        { error: "Project name is required" },
        { status: 400 },
      );
    }

    const [existingProject] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(eq(projects.name, name))
      .limit(1);

    if (existingProject) {
      return NextResponse.json(
        { error: "Project name already exists" },
        { status: 409 },
      );
    }

    const [project] = await db
      .insert(projects)
      .values({
        name,
        description,
        status,
      })
      .returning();

    return NextResponse.json(project, { status: 201 });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      return NextResponse.json(
        { error: "Project name already exists" },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { error: "Failed to create project" },
      { status: 500 },
    );
  }
}
