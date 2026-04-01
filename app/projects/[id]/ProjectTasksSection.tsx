"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { NewTask, Task, TaskPriority, TaskStatus } from "@/lib/schema";
import { PaginatedResponse } from "@/lib/types";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

type ProjectTasksSectionProps = {
  projectId: string;
  initialTasks: Task[];
  initialPagination: PaginatedResponse<Task>["pagination"];
  statusVariantMap: Record<TaskStatus, "default" | "secondary" | "outline">;
  priorityVariantMap: Record<TaskPriority, "default" | "secondary" | "destructive" | "outline">;
};

type TaskFormState = {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee: string;
  dueDate: string;
  labels: string[];
};

const defaultTaskFormState: TaskFormState = {
  title: "",
  description: "",
  status: "open",
  priority: "medium",
  assignee: "",
  dueDate: "",
  labels: [],
};

const availableStatusTransitions: Record<TaskStatus, TaskStatus[]> = {
  open: ["in_progress"],
  in_progress: ["in_review", "open"],
  in_review: ["completed", "in_progress"],
  completed: ["in_progress"],
};

export default function ProjectTasksSection({
  projectId,
  initialTasks,
  initialPagination,
  statusVariantMap,
  priorityVariantMap,
}: ProjectTasksSectionProps) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTaskStatus, setEditingTaskStatus] = useState<TaskStatus | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [form, setForm] = useState<TaskFormState>(defaultTaskFormState);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [pagination, setPagination] = useState(initialPagination);
  const [pageSize, setPageSize] = useState(initialPagination.pageSize || 20);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");

  const assignees = useMemo(
    () =>
      Array.from(
        new Set(
          tasks
            .map((task) => task.assignee?.trim())
            .filter((assignee): assignee is string => Boolean(assignee)),
        ),
      ).sort((left, right) => left.localeCompare(right)),
    [tasks],
  );

  const fetchTasks = async (page = pagination.page) => {
    setLoading(true);

    try {
      const queryParams = new URLSearchParams({
        projectId,
        page: String(page),
        pageSize: String(pageSize),
      });

      if (statusFilter !== "all") {
        queryParams.set("status", statusFilter);
      }

      if (priorityFilter !== "all") {
        queryParams.set("priority", priorityFilter);
      }

      if (assigneeFilter !== "all") {
        queryParams.set("assignee", assigneeFilter);
      }

      const response = await fetch(`http://localhost:3001/api/tasks?${queryParams.toString()}`);
      const result: PaginatedResponse<Task> = await response.json();

      setTasks(result.data);
      setPagination(result.pagination);
    } catch {
      alert("Failed to fetch tasks");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!createOpen && !editOpen) {
      setForm(defaultTaskFormState);
      setEditingTaskId(null);
      setEditingTaskStatus(null);
    }
  }, [createOpen, editOpen]);

  useEffect(() => {
    setTasks(initialTasks);
    setPagination(initialPagination);
    setPageSize(initialPagination.pageSize || 20);
  }, [initialPagination, initialTasks]);

  useEffect(() => {
    fetchTasks(1);
  }, [assigneeFilter, pageSize, priorityFilter, projectId, statusFilter]);

  const setField = <K extends keyof TaskFormState>(key: K, value: TaskFormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const openEditDialog = (task: Task) => {
    setEditingTaskId(task.id);
    setEditingTaskStatus(task.status);
    setForm({
      title: task.title,
      description: task.description ?? "",
      status: task.status,
      priority: task.priority,
      assignee: task.assignee ?? "",
      dueDate: task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : "",
      labels: task.labels ?? [],
    });
    setEditOpen(true);
  };

  const openDeleteDialog = (task: Task) => {
    setDeletingTask(task);
    setDeleteOpen(true);
  };

  const handleCreateTask = async () => {
    if (!form.title.trim()) {
      alert("Task title is required");
      return;
    }

    setSaving(true);
    try {
      const payload: NewTask = {
        title: form.title,
        projectId,
        description: form.description || null,
        status: form.status,
        priority: form.priority,
        assignee: form.assignee || null,
        dueDate: form.dueDate ? new Date(form.dueDate) : null,
        labels: form.labels.filter((label) => label.trim().length > 0),
      };

      const response = await fetch("http://localhost:3001/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.json();
        alert(error.error || "Failed to create task");
        return;
      }

      setCreateOpen(false);
      await fetchTasks(1);
      router.refresh();
    } catch {
      alert("Failed to create task");
    } finally {
      setSaving(false);
    }
  };

  const handleEditTask = async () => {
    if (!editingTaskId) {
      return;
    }

    if (!form.title.trim()) {
      alert("Task title is required");
      return;
    }

    setSaving(true);
    try {
      const payload: Partial<NewTask> = {
        title: form.title,
        description: form.description || null,
        status: form.status,
        priority: form.priority,
        assignee: form.assignee || null,
        dueDate: form.dueDate ? new Date(form.dueDate) : null,
        labels: form.labels.filter((label) => label.trim().length > 0),
      };

      const response = await fetch(`http://localhost:3001/api/tasks/${editingTaskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.json();
        alert(error.error || "Failed to update task");
        return;
      }

      setEditOpen(false);
      await fetchTasks();
      router.refresh();
    } catch {
      alert("Failed to update task");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTask = async () => {
    if (!deletingTask) {
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`http://localhost:3001/api/tasks/${deletingTask.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const error = await response.json();
        alert(error.error || "Failed to delete task");
        return;
      }

      setDeleteOpen(false);
      setDeletingTask(null);
      const nextPage =
        tasks.length === 1 && pagination.page > 1 ? pagination.page - 1 : pagination.page;
      await fetchTasks(nextPage);
      router.refresh();
    } catch {
      alert("Failed to delete task");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold">Tasks</h2>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger render={<Button>Create Task</Button>} />
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Task</DialogTitle>
              <DialogDescription>Add a new task to this project.</DialogDescription>
            </DialogHeader>
            <TaskForm form={form} onChange={setField} />
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={saving}>
                Cancel
              </Button>
              <Button onClick={handleCreateTask} disabled={saving}>
                {saving ? "Creating..." : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="mb-4 grid gap-4 md:grid-cols-3">
        <div>
          <label className="mb-1 block text-sm font-medium">Filter by Status</label>
          <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value || "all")}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="in_review">In Review</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Filter by Priority</label>
          <Select value={priorityFilter} onValueChange={(value) => setPriorityFilter(value || "all")}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Filter by Assignee</label>
          <Select value={assigneeFilter} onValueChange={(value) => setAssigneeFilter(value || "all")}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">All</SelectItem>
                {assignees.map((assignee) => (
                  <SelectItem key={assignee} value={assignee}>
                    {assignee}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Title</TableHead>
            <TableHead>Description</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Priority</TableHead>
            <TableHead>Assignee</TableHead>
            <TableHead>Labels</TableHead>
            <TableHead>Due Date</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            <TableRow>
              <TableCell colSpan={8} className="text-center text-muted-foreground">
                Loading tasks...
              </TableCell>
            </TableRow>
          ) : tasks.length === 0 ? (
            <TableRow>
              <TableCell colSpan={8} className="text-center text-muted-foreground">
                No tasks match the current filters.
              </TableCell>
            </TableRow>
          ) : (
            tasks.map((task) => (
              <TableRow key={task.id}>
                <TableCell className="font-medium">{task.title}</TableCell>
                <TableCell>{task.description || "No description"}</TableCell>
                <TableCell>
                  <Badge variant={statusVariantMap[task.status]}>{task.status}</Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={priorityVariantMap[task.priority]}>{task.priority}</Badge>
                </TableCell>
                <TableCell>{task.assignee || "Unassigned"}</TableCell>
                <TableCell>
                  {(task.labels?.length ?? 0) > 0 ? task.labels?.join(", ") : "No labels"}
                </TableCell>
                <TableCell>
                  {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : "No due date"}
                </TableCell>
                <TableCell className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => openEditDialog(task)}>
                    Edit
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => openDeleteDialog(task)}
                  >
                    Delete
                  </Button>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="w-full md:w-32">
          <label className="mb-1 block text-sm font-medium">Page Size</label>
          <Select value={String(pageSize)} onValueChange={(value) => setPageSize(Number(value) || 20)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="20">20</SelectItem>
                <SelectItem value="50">50</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        {pagination.totalPages > 1 && (
          <Pagination className="mx-0 md:ml-auto md:w-auto">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href="#"
                  onClick={(event) => {
                    event.preventDefault();
                    if (pagination.page > 1 && !loading) {
                      fetchTasks(pagination.page - 1);
                    }
                  }}
                />
              </PaginationItem>
              {Array.from({ length: pagination.totalPages }, (_, index) => index + 1).map((page) => (
                <PaginationItem key={page}>
                  <PaginationLink
                    href="#"
                    isActive={page === pagination.page}
                    onClick={(event) => {
                      event.preventDefault();
                      if (!loading && page !== pagination.page) {
                        fetchTasks(page);
                      }
                    }}
                  >
                    {page}
                  </PaginationLink>
                </PaginationItem>
              ))}
              <PaginationItem>
                <PaginationNext
                  href="#"
                  onClick={(event) => {
                    event.preventDefault();
                    if (pagination.page < pagination.totalPages && !loading) {
                      fetchTasks(pagination.page + 1);
                    }
                  }}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        )}
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Task</DialogTitle>
            <DialogDescription>Update this task&apos;s details.</DialogDescription>
          </DialogHeader>
            <TaskForm
              form={form}
              onChange={setField}
              allowedStatuses={
                editingTaskStatus
                ? [editingTaskStatus, ...availableStatusTransitions[editingTaskStatus]]
                : undefined
            }
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleEditTask} disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Task</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete {deletingTask?.title ?? "this task"}? This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteTask} disabled={saving}>
              {saving ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function TaskForm({
  form,
  onChange,
  allowedStatuses,
}: {
  form: TaskFormState;
  onChange: <K extends keyof TaskFormState>(key: K, value: TaskFormState[K]) => void;
  allowedStatuses?: TaskStatus[];
}) {
  const updateLabel = (index: number, value: string) => {
    const nextLabels = [...form.labels];
    nextLabels[index] = value;
    onChange("labels", nextLabels);
  };

  const addLabel = () => {
    onChange("labels", [...form.labels, ""]);
  };

  const removeLabel = (index: number) => {
    onChange(
      "labels",
      form.labels.filter((_, currentIndex) => currentIndex !== index),
    );
  };

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="task-title" className="mb-1 block text-sm font-medium">
          Title
        </label>
        <input
          id="task-title"
          type="text"
          value={form.title}
          onChange={(event) => onChange("title", event.target.value)}
          className="w-full rounded border px-3 py-2"
        />
      </div>
      <div>
        <label htmlFor="task-description" className="mb-1 block text-sm font-medium">
          Description
        </label>
        <textarea
          id="task-description"
          value={form.description}
          onChange={(event) => onChange("description", event.target.value)}
          className="w-full rounded border px-3 py-2"
          rows={3}
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="task-status" className="mb-1 block text-sm font-medium">
            Status
          </label>
          <Select value={form.status} onValueChange={(value) => onChange("status", value as TaskStatus)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {(allowedStatuses ?? ["open", "in_progress", "in_review", "completed"]).map(
                  (status) => (
                    <SelectItem key={status} value={status}>
                      {status === "in_progress"
                        ? "In Progress"
                        : status === "in_review"
                          ? "In Review"
                          : status.charAt(0).toUpperCase() + status.slice(1)}
                    </SelectItem>
                  ),
                )}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <div>
          <label htmlFor="task-priority" className="mb-1 block text-sm font-medium">
            Priority
          </label>
          <Select
            value={form.priority}
            onValueChange={(value) => onChange("priority", value as TaskPriority)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="task-assignee" className="mb-1 block text-sm font-medium">
            Assignee
          </label>
          <input
            id="task-assignee"
            type="text"
            value={form.assignee}
            onChange={(event) => onChange("assignee", event.target.value)}
            className="w-full rounded border px-3 py-2"
          />
        </div>
        <div>
          <label htmlFor="task-due-date" className="mb-1 block text-sm font-medium">
            Due Date
          </label>
          <input
            id="task-due-date"
            type="date"
            value={form.dueDate}
            onChange={(event) => onChange("dueDate", event.target.value)}
            className="w-full rounded border px-3 py-2"
          />
        </div>
      </div>
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <label className="block text-sm font-medium">Labels</label>
          <Button type="button" variant="outline" size="sm" onClick={addLabel}>
            Add Label
          </Button>
        </div>
        {form.labels.length === 0 ? (
          <p className="text-sm text-muted-foreground">No labels added.</p>
        ) : (
          <div className="space-y-2">
            {form.labels.map((label, index) => (
              <div key={index} className="flex items-center gap-2">
                <input
                  type="text"
                  value={label}
                  onChange={(event) => updateLabel(index, event.target.value)}
                  className="w-full rounded border px-3 py-2"
                  placeholder="Enter label"
                />
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => removeLabel(index)}
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
