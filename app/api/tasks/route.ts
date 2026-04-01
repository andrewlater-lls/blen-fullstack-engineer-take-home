import { db } from "@/lib/db";
import { TaskPriority, TaskStatus, tasks, projects} from "@/lib/schema";
import { and, count, desc, eq, SQL } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

/**
 * GET /api/tasks
 *
 * Returns a paginated list of tasks, ordered by creation date (newest first).
 *
 * Query parameters:
 *   - page (optional): Page number, defaults to 1
 *   - pageSize (optional): Items per page, defaults to 20
 *   - status (optional): Filter by task status
 *   - priority (optional): Filter by task priority
 *   - assignee (optional): Filter by assignee name
 *   - projectId (optional): Filter by project ID
 *
 * Response: PaginatedResponse<Task>
 *   {
 *     data: Task[],
 *     pagination: { page, pageSize, total, totalPages }
 *   }
 *
 * Drizzle hints:
 *   - Build conditions array with `and()` for multiple filters
 *   - Use `.limit(pageSize).offset((page - 1) * pageSize)` for pagination
 *   - Use a separate count query for total
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const pageSize = Math.max(
    1,
    Number.parseInt(searchParams.get("pageSize") ?? "20", 10) || 20,
  );
  const status = searchParams.get("status");
  const priority = searchParams.get("priority");
  const assignee = searchParams.get("assignee");
  const projectId = searchParams.get("projectId");

  const conditions: SQL[] = [];

  if (status) {
    conditions.push(eq(tasks.status, status as TaskStatus));
  }

  if (priority) {
    conditions.push(eq(tasks.priority, priority as TaskPriority));
  }

  if (assignee) {
    conditions.push(eq(tasks.assignee, assignee));
  }

  if (projectId) {
    conditions.push(eq(tasks.projectId, projectId));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const data = await (whereClause
    ? db
        .select()
        .from(tasks)
        .where(whereClause)
        .orderBy(desc(tasks.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize)
    : db
        .select()
        .from(tasks)
        .orderBy(desc(tasks.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize));

  // Consider running this count query at the same time as the data query if latency becomes important.
  const totalResult = await (whereClause
    ? db.select({ total: count() }).from(tasks).where(whereClause)
    : db.select({ total: count() }).from(tasks));

  const total = Number(totalResult[0]?.total ?? 0);

  return NextResponse.json({
    data,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  });
}

/**
 * POST /api/tasks
 *
 * Creates a new task.
 *
 * Request body:
 *   - title (required): Task title — return 400 if missing
 *   - projectId (required): UUID of the parent project — return 400 if missing or project not found
 *   - description (optional): Task description
 *   - status (optional): Defaults to "open"
 *   - priority (optional): Defaults to "medium"
 *   - assignee (optional): Assignee name
 *   - dueDate (optional): ISO date string
 *   - labels (optional): Array of label strings
 *
 * Response: 201 with the created Task
 *
 * Drizzle hints:
 *   - Verify projectId exists: `db.query.projects.findFirst({ where: eq(projects.id, projectId) })`
 *   - Use `db.insert(tasks).values({ ... }).returning()`
 */
export async function POST(_request: NextRequest) {
  // TODO: Implement

  try {
    const body = await _request.json();
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const projectId =
      typeof body?.projectId === "string" ? body.projectId.trim() : "";

    if (!title) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }

    if (!projectId) {
      return NextResponse.json({ error: "Project ID is required" }, { status: 400 });
    }

   const project = await db.query.projects.findFirst({
     where: eq(projects.id, projectId),
   });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 400 });
    }

    const [newTask] = await db
      .insert(tasks)
      .values({
        title,
        projectId,
        description:
          typeof body?.description === "string"
            ? body.description.trim()
            : undefined,
        status:
          body?.status === "open" ||
          body?.status === "in_progress" ||
          body?.status === "in_review" ||
          body?.status === "completed"
            ? body.status
            : "open",
        priority:
          body?.priority === "low" ||
          body?.priority === "medium" ||
          body?.priority === "high" ||
          body?.priority === "critical"
            ? body.priority
            : "medium",
        assignee:
          typeof body?.assignee === "string"
            ? body.assignee.trim()
            : undefined,
        dueDate: typeof body?.dueDate === "string" ? new Date(body.dueDate) : undefined,
        labels: Array.isArray(body?.labels)
          ? body.labels.filter((label: unknown) => typeof label === "string")
          : undefined,
      })
      .returning();

    return NextResponse.json(newTask, { status: 201 });  
  }
  catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      return NextResponse.json(
        { error: "Task name already exists" },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { error: "Failed to create task" },
      { status: 500 },
    );

  }
}
