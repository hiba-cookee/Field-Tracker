"use client";

import React, { useState, useEffect } from "react";
import { Users, UserPlus, Trash2, MapPin, X, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import Header from "@/components/Header";

interface User {
  id: string;
  email: string;
  name: string;
  created_at: string;
  last_sign_in_at: string | null;
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  
  // Add User Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const savedTheme = localStorage.getItem("field-tracker-theme") as "dark" | "light" | null;
    if (savedTheme) setTheme(savedTheme);
    fetchUsers();
  }, []);

  const handleThemeToggle = () => {
    setTheme(prev => {
      const next = prev === "light" ? "dark" : "light";
      localStorage.setItem("field-tracker-theme", next);
      return next;
    });
  };

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/users");
      const data = await res.json();
      if (data.success) {
        setUsers(data.users);
      } else {
        console.error("Failed to fetch users:", data.error);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName, email: newEmail, password: newPassword })
      });
      const data = await res.json();

      if (data.success) {
        setSuccess(`User ${data.user.name} added successfully!`);
        setNewName("");
        setNewEmail("");
        setNewPassword("");
        fetchUsers();
        setTimeout(() => setIsModalOpen(false), 2000);
      } else {
        setError(data.error || "Failed to create user");
      }
    } catch (err: any) {
      setError("An unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteUser = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to permanently delete ${name}?`)) return;

    try {
      const res = await fetch(`/api/users?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        setUsers(users.filter(u => u.id !== id));
      } else {
        alert(`Failed to delete user: ${data.error}`);
      }
    } catch (err) {
      console.error(err);
      alert("Error deleting user.");
    }
  };

  const isLight = theme === "light";

  return (
    <div className={`min-h-screen w-full flex flex-col transition-colors duration-300 ${
      isLight ? "bg-zinc-50 text-zinc-900" : "bg-zinc-950 text-zinc-100"
    }`}>
      <Header isSimulating={false} isStaffActive={false} theme={theme} onThemeToggle={handleThemeToggle} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-8 md:px-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-black tracking-tight flex items-center gap-3">
              <Users className="h-8 w-8 text-emerald-500" /> 
              Field Executives Management
            </h1>
            <p className={`mt-1 text-sm font-medium ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
              Manage your field workers and view their specific tracking routes.
            </p>
          </div>
          <button
            onClick={() => {
              setIsModalOpen(true);
              setSuccess(null);
              setError(null);
            }}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/40 hover:scale-105 active:scale-95 transition-all"
          >
            <UserPlus className="h-4 w-4" /> Add Field Worker
          </button>
        </div>

        {/* Users Table */}
        <div className={`rounded-2xl border backdrop-blur-md overflow-hidden shadow-xl ${
          isLight ? "bg-white/80 border-zinc-200/80" : "bg-zinc-900/50 border-white/10"
        }`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className={`text-xs uppercase tracking-wider font-extrabold border-b ${
                  isLight ? "border-zinc-200 bg-zinc-100/50 text-zinc-500" : "border-white/10 bg-black/20 text-zinc-400"
                }`}>
                  <th className="px-6 py-4">Name</th>
                  <th className="px-6 py-4">Email</th>
                  <th className="px-6 py-4">Registered</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center">
                      <Loader2 className="h-8 w-8 animate-spin mx-auto text-emerald-500" />
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={4} className={`px-6 py-12 text-center text-sm font-semibold ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
                      No field workers registered yet. Add one above!
                    </td>
                  </tr>
                ) : (
                  users.map((user) => (
                    <tr key={user.id} className={`border-b last:border-0 transition-colors ${
                      isLight ? "border-zinc-100 hover:bg-zinc-50" : "border-white/5 hover:bg-white/5"
                    }`}>
                      <td className="px-6 py-4 font-bold">{user.name}</td>
                      <td className={`px-6 py-4 text-sm font-mono ${isLight ? "text-zinc-600" : "text-zinc-400"}`}>
                        {user.email}
                      </td>
                      <td className={`px-6 py-4 text-xs font-semibold ${isLight ? "text-zinc-500" : "text-zinc-500"}`}>
                        {new Date(user.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 text-right flex justify-end gap-3">
                        <Link
                          href={`/?userId=${user.id}`}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all hover:scale-105 active:scale-95 ${
                            isLight
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20"
                          }`}
                        >
                          <MapPin className="h-3.5 w-3.5" /> View Map
                        </Link>
                        <button
                          onClick={() => handleDeleteUser(user.id, user.name)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all hover:scale-105 active:scale-95 ${
                            isLight
                              ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
                              : "bg-rose-500/10 text-rose-400 hover:bg-rose-500/20"
                          }`}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Add User Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className={`w-full max-w-md rounded-2xl shadow-2xl overflow-hidden ${
            isLight ? "bg-white border border-zinc-200" : "bg-zinc-900 border border-white/10"
          }`}>
            <div className="flex justify-between items-center p-5 border-b border-inherit">
              <h2 className="text-xl font-black flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-emerald-500" /> Register Worker
              </h2>
              <button 
                onClick={() => setIsModalOpen(false)}
                className={`p-1.5 rounded-lg transition-colors ${isLight ? "hover:bg-zinc-100" : "hover:bg-white/10"}`}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <form onSubmit={handleAddUser} className="p-5 space-y-4">
              {error && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-500/10 text-rose-500 text-sm font-semibold border border-rose-500/20">
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                  <p>{error}</p>
                </div>
              )}
              {success && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-500/10 text-emerald-500 text-sm font-semibold border border-emerald-500/20">
                  <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
                  <p>{success}</p>
                </div>
              )}

              <div className="space-y-1.5">
                <label className={`text-xs font-bold uppercase tracking-wider ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>Full Name</label>
                <input 
                  type="text"
                  required
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  className={`w-full px-4 py-2.5 rounded-xl text-sm font-medium border outline-none transition-all focus:ring-2 focus:ring-emerald-500/50 ${
                    isLight ? "bg-zinc-50 border-zinc-200 text-zinc-900" : "bg-black/50 border-white/10 text-white"
                  }`}
                  placeholder="John Doe"
                />
              </div>

              <div className="space-y-1.5">
                <label className={`text-xs font-bold uppercase tracking-wider ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>Email Address</label>
                <input 
                  type="email"
                  required
                  value={newEmail}
                  onChange={e => setNewEmail(e.target.value)}
                  className={`w-full px-4 py-2.5 rounded-xl text-sm font-medium border outline-none transition-all focus:ring-2 focus:ring-emerald-500/50 ${
                    isLight ? "bg-zinc-50 border-zinc-200 text-zinc-900" : "bg-black/50 border-white/10 text-white"
                  }`}
                  placeholder="john@fieldtracker.com"
                />
              </div>

              <div className="space-y-1.5">
                <label className={`text-xs font-bold uppercase tracking-wider ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>App Password</label>
                <input 
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  className={`w-full px-4 py-2.5 rounded-xl text-sm font-medium border outline-none transition-all focus:ring-2 focus:ring-emerald-500/50 ${
                    isLight ? "bg-zinc-50 border-zinc-200 text-zinc-900" : "bg-black/50 border-white/10 text-white"
                  }`}
                  placeholder="Min. 6 characters"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors ${
                    isLight ? "hover:bg-zinc-100 text-zinc-600" : "hover:bg-white/10 text-zinc-300"
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex items-center gap-2 px-6 py-2 rounded-xl text-sm font-bold bg-emerald-500 hover:bg-emerald-400 text-zinc-950 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-emerald-500/20"
                >
                  {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                  {isSubmitting ? "Creating..." : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
