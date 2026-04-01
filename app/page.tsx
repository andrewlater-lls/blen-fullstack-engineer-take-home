/**
 * Projects Dashboard
 *
 * TODO: Build a projects list page that:
 * - Fetches projects from GET /api/projects (can use a Server Component or client-side fetch)
 * - Displays each project as a card with name, description, status, and task count
 * - Links to /projects/[id] for the detail view
 * - Includes a way to create new projects
 *
 * Consider using Server Components for the initial data fetch and
 * Client Components for interactive elements (forms, dialogs).
 */

"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
  SelectGroup,
  SelectItem,
}
from "@/components/ui/select";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ThemeToggle } from "@/components/theme-toggle";
import { NewProject, Project } from "@/lib/schema";
import Link from "next/link";
import { useState, useEffect } from "react";

type ProjectWithTasks = Project & {
  taskCount?: number;
  completedTaskCount?: number;
};

export default function HomePage() {
  const [status, setStatus] = useState<string>("");
  const [includeTasks, setIncludeTasks] = useState(false);
  const [projects, setProjects] = useState<ProjectWithTasks[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [newProjectDescription, setNewProjectDescription] = useState("");
  const [newProjectStatus, setNewProjectStatus] = useState<"active" | "completed" | "archived">("active");
  const [creating, setCreating] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editProjectName, setEditProjectName] = useState("");
  const [editProjectDescription, setEditProjectDescription] = useState("");
  const [editProjectStatus, setEditProjectStatus] = useState<"active" | "completed" | "archived">("active");
  const [editing, setEditing] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingProjectId, setDeletingProjectId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchProjects = async () => {
    setLoading(true);
    const queryParams = new URLSearchParams();
    if (status) queryParams.set("status", status);
    if (includeTasks) queryParams.set("includeTasks", "true");

    const url = `http://localhost:3001/api/projects${queryParams.toString() ? `?${queryParams.toString()}` : ""}`;

    try {
      const response = await fetch(url);
      const data: ProjectWithTasks[] = await response.json();
      setProjects(data);
    } catch (error) {
      console.error("Failed to fetch projects:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, [status, includeTasks]);


  const handleStatusChange = (value: string | null) => {
    setStatus(value ?? "all")
  }

  const handleCreateProject = async () => {
    if (!newProjectName.trim()) {
      alert("Project name is required");
      return;
    }

    setCreating(true);
    try {
      const payload: NewProject = {
        name: newProjectName,
        description: newProjectDescription || null,
        status: newProjectStatus,
      };

      const response = await fetch("http://localhost:3001/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.json();
        alert(error.error || "Failed to create project");
        return;
      }

      setDialogOpen(false);
      setNewProjectName("");
      setNewProjectDescription("");
      setNewProjectStatus("active");
      fetchProjects();
    } catch (error) {
      console.error("Failed to create project:", error);
      alert("Failed to create project");
    } finally {
      setCreating(false);
    }
  }

  const handleEditProject = async () => {
    if (!editProjectName.trim()) {
      alert("Project name is required");
      return;
    }

    const existingProject = projects.find((project) => project.id === editingProjectId);
    if (!existingProject) {
      alert("Project not found");
      return;
    }

    setEditing(true);
    try {
      const payload: Project = {
        id: existingProject.id,
        name: editProjectName,
        description: editProjectDescription || null,
        status: editProjectStatus,
        createdAt: existingProject.createdAt,
        updatedAt: existingProject.updatedAt,
      };

      const response = await fetch(`http://localhost:3001/api/projects/${editingProjectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.json();
        alert(error.error || "Failed to update project");
        return;
      }

      setEditDialogOpen(false);
      setEditingProjectId(null);
      fetchProjects();
    } catch (error) {
      console.error("Failed to update project:", error);
      alert("Failed to update project");
    } finally {
      setEditing(false);
    }
  }

  const handleDeleteProject = async () => {
    setDeleting(true);
    try {
      const response = await fetch(`http://localhost:3001/api/projects/${deletingProjectId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const error = await response.json();
        alert(error.error || "Failed to delete project");
        return;
      }

      setDeleteDialogOpen(false);
      setDeletingProjectId(null);
      fetchProjects();
    } catch (error) {
      console.error("Failed to delete project:", error);
      alert("Failed to delete project");
    } finally {
      setDeleting(false);
    }
  }

  const openEditDialog = (project: ProjectWithTasks) => {
    setEditingProjectId(project.id);
    setEditProjectName(project.name);
    setEditProjectDescription(project.description || "");
    setEditProjectStatus(project.status as "active" | "completed" | "archived");
    setEditDialogOpen(true);
  }

  const openDeleteDialog = (projectId: string) => {
    setDeletingProjectId(projectId);
    setDeleteDialogOpen(true);
  }

  return (
    <main className="min-h-screen p-8">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="text-3xl font-bold">Projects</h1>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger>
              <Button>Create Project</Button>
            </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Project</DialogTitle>
              <DialogDescription>
                Add a new project to your dashboard.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label htmlFor="project-name" className="block text-sm font-medium mb-1">
                  Project Name
                </label>
                <input
                  id="project-name"
                  type="text"
                  placeholder="Enter project name"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  className="w-full border rounded px-3 py-2"
                />
              </div>
              <div>
                <label htmlFor="project-description" className="block text-sm font-medium mb-1">
                  Description
                </label>
                <textarea
                  id="project-description"
                  placeholder="Enter project description"
                  value={newProjectDescription}
                  onChange={(e) => setNewProjectDescription(e.target.value)}
                  className="w-full border rounded px-3 py-2"
                  rows={3}
                />
              </div>
              <div>
                <label htmlFor="project-status" className="block text-sm font-medium mb-1">
                  Status
                </label>
                <Select value={newProjectStatus} onValueChange={(value) => setNewProjectStatus(value as "active" | "completed" | "archived")}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="archived">Archived</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
              <Button
                onClick={handleCreateProject}
                disabled={creating}
                className="w-full"
              >
                {creating ? "Creating..." : "Create"}
              </Button>
            </div>
          </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="mb-6 flex gap-4">
        <Select value={status} onValueChange={handleStatusChange}>
          <SelectTrigger className="w-full max-w-48">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
            <SelectItem value="">All</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
              
            </SelectGroup>
          
          </SelectContent>
        </Select>

        <div className="flex items-center gap-2 self-center">
          <Checkbox
            id="includeTasks"
            checked={includeTasks}
            onCheckedChange={(checked) => setIncludeTasks(checked === true)}
            className="shrink-0"
          />
          <label htmlFor="includeTasks" className="text-sm font-medium">
            Include Tasks
          </label>
        </div>
 
      </div>

      {loading ? (
        <p>Loading...</p>
      ) : projects.length === 0 ? (
        <p className="text-muted-foreground">No projects yet. Create one to get started.</p>
      ) : (
        <Table>
         
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Status</TableHead>
              {includeTasks && (
                <>
                  <TableHead>Task Count</TableHead>
                  <TableHead>Completed Task Count</TableHead>
                </>
              )}
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {projects.map((project) => (
              <TableRow key={project.id}>
                <TableCell className="font-medium">
                  <Link
                    href={`/projects/${project.id}`}
                    className="underline-offset-4 transition hover:underline hover:text-primary"
                  >
                    {project.name}
                  </Link>
                </TableCell>
                <TableCell>{project.description}</TableCell>
                <TableCell>{project.status}</TableCell>
    
                {includeTasks && (
                  <>
                    <TableCell>
                      {project.taskCount}
                    </TableCell>
                    <TableCell>
                      {project.completedTaskCount}
                    </TableCell>
                  </>
                )}
                <TableCell className="flex gap-2">
                  <Button
                    onClick={() => openEditDialog(project)}
                    variant="outline"
                    size="sm"
                  >
                    Edit
                  </Button>
                  <Button
                    onClick={() => openDeleteDialog(project.id)}
                    variant="destructive"
                    size="sm"
                  >
                    Delete
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Project</DialogTitle>
            <DialogDescription>
              Update your project details.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label htmlFor="edit-project-name" className="block text-sm font-medium mb-1">
                Project Name
              </label>
              <input
                id="edit-project-name"
                type="text"
                value={editProjectName}
                onChange={(e) => setEditProjectName(e.target.value)}
                className="w-full border rounded px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="edit-project-description" className="block text-sm font-medium mb-1">
                Description
              </label>
              <textarea
                id="edit-project-description"
                value={editProjectDescription}
                onChange={(e) => setEditProjectDescription(e.target.value)}
                className="w-full border rounded px-3 py-2"
                rows={3}
              />
            </div>
            <div>
              <label htmlFor="edit-project-status" className="block text-sm font-medium mb-1">
                Status
              </label>
              <Select value={editProjectStatus} onValueChange={(value) => setEditProjectStatus(value as "active" | "completed" | "archived")}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="archived">Archived</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={handleEditProject}
              disabled={editing}
              className="w-full"
            >
              {editing ? "Updating..." : "Update"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Delete</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this project? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2 justify-end">
            <Button
              onClick={() => setDeleteDialogOpen(false)}
              variant="outline"
            >
              Cancel
            </Button>
            <Button
              onClick={handleDeleteProject}
              variant="destructive"
              disabled={deleting}
            >
              {deleting ? "Deleting..." : "Delete"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
