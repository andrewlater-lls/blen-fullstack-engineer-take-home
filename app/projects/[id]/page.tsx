/**
 * Project Detail Page
 *
 * TODO: Build a project detail page that:
 * - Uses the [id] param to fetch the project from GET /api/projects/:id
 * - Displays project info and task counts summary
 * - Lists all tasks with status/priority badges
 * - Allows creating, editing, and deleting tasks
 * - Supports filtering tasks by status, priority, and assignee
 * - Handles task status transitions (open -> in_progress -> in_review -> completed)
 *
 * The params are async in Next.js 16: const { id } = await params;
 */

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ThemeToggle } from "@/components/theme-toggle";
import { Project, Task, TaskPriority, TaskStatus } from "@/lib/schema";
import { PaginatedResponse } from "@/lib/types";
import Link from "next/link";
import DeleteProjectButton from "./DeleteProjectButton";
import ProjectTasksSection from "./ProjectTasksSection";

type ProjectWithTasks = Project & {
  taskCount?: number;
  completedTaskCount?: number;
};

const statusVariantMap: Record<TaskStatus, "default" | "secondary" | "outline"> = {
  open: "outline",
  in_progress: "secondary",
  in_review: "secondary",
  completed: "default",
};

const priorityVariantMap: Record<TaskPriority, "default" | "secondary" | "destructive" | "outline"> = {
  low: "outline",
  medium: "secondary",
  high: "default",
  critical: "destructive",
};

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const response = await fetch(`http://localhost:3001/api/projects/${id}`, {
    cache: "no-store",
  });

  const projectDetails: ProjectWithTasks = await response.json();

  const taskResponse = await fetch(`http://localhost:3001/api/tasks?projectId=${id}`, {
    cache: "no-store",
  });

  const tasksResult: PaginatedResponse<Task> = await taskResponse.json();
  const tasks = tasksResult.data;

  return (
    <main className="min-h-screen p-8">
      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{projectDetails.name}</h1>
          <p className="text-muted-foreground">Project ID: {id}</p>
          <Button variant="outline" size="sm" className="mt-3">
            <Link href="/">Back</Link>
          </Button>
        </div>
        <ThemeToggle />
      </div>

      <section className="mb-8">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-4">
              <CardTitle>Project Details</CardTitle>
              <DeleteProjectButton
                projectId={projectDetails.id}
                projectName={projectDetails.name}
              />
            </div>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-sm text-muted-foreground">Description</p>
              <p>{projectDetails.description || "No description provided"}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Status</p>
              <Badge variant="outline">{projectDetails.status}</Badge>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Task Count</p>
              <p>{projectDetails.taskCount ?? 0}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Completed Tasks</p>
              <p>{projectDetails.completedTaskCount ?? 0}</p>
            </div>
          </CardContent>
        </Card>
      </section>

      <ProjectTasksSection
        projectId={projectDetails.id}
        initialTasks={tasks}
        initialPagination={tasksResult.pagination}
        statusVariantMap={statusVariantMap}
        priorityVariantMap={priorityVariantMap}
      />
    </main>
  );
}
