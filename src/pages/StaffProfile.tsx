import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Save, Trash2, Upload, Pencil, User, Calendar, Briefcase, Building2, X, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Staff, Room } from "@/types/database";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

const roleLabels: Record<string, string> = {
  super_admin: "Super Admin",
  administrator: "Administrator",
  teacher: "Teacher",
};

const CLASS_CATEGORIES = ["BABY", "TODDLER", "KIDS", "PRETEEN", "PRIVATE"] as const;

const classCategoryColors: Record<string, string> = {
  BABY: "bg-pink-100 text-pink-700",
  TODDLER: "bg-yellow-100 text-yellow-700",
  KIDS: "bg-blue-100 text-blue-700",
  PRETEEN: "bg-purple-100 text-purple-700",
  PRIVATE: "bg-emerald-100 text-emerald-700",
};

export default function StaffProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { staffInfo } = useAuth();
  const isSuperAdmin = staffInfo?.role === "super_admin";
  const [staff, setStaff] = useState<Staff | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [staffRooms, setStaffRooms] = useState<Room[]>([]);
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>([]);
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone_number: "",
    date_of_birth: "",
    gender: "",
    address: "",
    role: "teacher",
    status: "active",
    joining_date: "",
    photo_url: "",
  });

  // Rooms filtered by selected classes
  const classRooms = selectedClasses.length > 0
    ? rooms.filter((r) => selectedClasses.some((cat) => r.name.startsWith(cat + " ")))
    : rooms;

  const fetchStaff = async () => {
    if (!id) return;
    setLoading(true);

    const { data: staffData, error } = await supabase
      .from("staff")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      toast.error("Failed to load staff details");
      navigate("/staff");
      return;
    }

    // Fetch staff rooms
    const { data: staffRoomsData } = await supabase
      .from("staff_rooms")
      .select("room_id, rooms(*)")
      .eq("staff_id", id);

    const assignedRooms = staffRoomsData?.map((sr: any) => sr.rooms).filter(Boolean) || [];
    const classCategories: string[] = (staffData as any).class_category || [];

    setStaff(staffData as unknown as Staff);
    setStaffRooms(assignedRooms);
    setSelectedClasses(classCategories);
    setFormData({
      name: staffData.name || "",
      email: staffData.email || "",
      phone_number: staffData.phone_number || "",
      date_of_birth: staffData.date_of_birth || "",
      gender: staffData.gender || "",
      address: staffData.address || "",
      role: staffData.role || "teacher",
      status: staffData.status || "active",
      joining_date: staffData.joining_date || "",
      photo_url: staffData.photo_url || "",
    });
    setSelectedRoomIds(staffRoomsData?.map((sr) => sr.room_id) || []);
    setLoading(false);
  };

  const fetchRooms = async () => {
    const { data } = await supabase.from("rooms").select("*").order("name");
    if (data) setRooms(data as Room[]);
  };

  useEffect(() => {
    fetchStaff();
    fetchRooms();
  }, [id]);

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleClassToggle = (cat: string) => {
    setSelectedClasses((prev) => {
      const newClasses = prev.includes(cat)
        ? prev.filter((c) => c !== cat)
        : [...prev, cat];
      
      // Auto-assign rooms for the selected classes
      const autoRooms = rooms
        .filter((r) => newClasses.some((c) => r.name.startsWith(c + " ")))
        .map((r) => r.id);
      setSelectedRoomIds(autoRooms);
      
      return newClasses;
    });
  };

  const handleRoomToggle = (roomId: string) => {
    setSelectedRoomIds((prev) =>
      prev.includes(roomId)
        ? prev.filter((id) => id !== roomId)
        : [...prev, roomId]
    );
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !id) return;

    setUploading(true);
    const fileExt = file.name.split(".").pop();
    const filePath = `staff/${id}/${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from("student-photos")
      .upload(filePath, file);

    if (uploadError) {
      toast.error("Failed to upload photo");
      setUploading(false);
      return;
    }

    const { data: urlData } = supabase.storage
      .from("student-photos")
      .getPublicUrl(filePath);

    setFormData((prev) => ({ ...prev, photo_url: urlData.publicUrl }));
    setUploading(false);
    toast.success("Photo uploaded");
  };

  const clearPasswordFields = () => {
    setNewPassword("");
    setConfirmPassword("");
    setShowPassword(false);
  };

  const handleSave = async () => {
    if (!id) return;

    const wantsPasswordChange = isSuperAdmin && newPassword.trim().length > 0;
    if (wantsPasswordChange) {
      const loginEmail = (staff?.email || formData.email).trim();
      if (!loginEmail) {
        toast.error("Email is required to update login password");
        return;
      }
      if (newPassword.length < 6) {
        toast.error("Password must be at least 6 characters");
        return;
      }
      if (newPassword !== confirmPassword) {
        toast.error("Passwords do not match");
        return;
      }
    }

    setSaving(true);

    const { error: updateError } = await supabase
      .from("staff")
      .update({
        name: formData.name,
        email: formData.email || null,
        phone_number: formData.phone_number || null,
        date_of_birth: formData.date_of_birth || null,
        gender: formData.gender || null,
        address: formData.address || null,
        role: formData.role,
        status: formData.status,
        joining_date: formData.joining_date || null,
        photo_url: formData.photo_url || null,
        class_category: selectedClasses.length > 0 ? selectedClasses : null,
      } as any)
      .eq("id", id);

    if (updateError) {
      toast.error("Failed to update staff");
      setSaving(false);
      return;
    }

    // Update staff rooms
    await supabase.from("staff_rooms").delete().eq("staff_id", id);

    if (selectedRoomIds.length > 0) {
      const roomInserts = selectedRoomIds.map((roomId) => ({
        staff_id: id,
        room_id: roomId,
      }));
      await supabase.from("staff_rooms").insert(roomInserts);
    }

    // Optional: only change Auth password when super_admin fills the fields.
    // Leaving them empty leaves the existing password untouched.
    // Use the existing staff email (Auth account), not a newly typed email.
    if (wantsPasswordChange) {
      const loginEmail = (staff?.email || formData.email).trim().toLowerCase();
      const { data: pwResult, error: pwError } = await supabase.functions.invoke(
        "update-user-password",
        {
          body: {
            email: loginEmail,
            new_password: newPassword,
          },
        }
      );

      let payload = pwResult as { error?: string; success?: boolean } | null;
      if (pwError && !payload?.error) {
        try {
          const context = (pwError as { context?: Response }).context;
          if (context && typeof context.json === "function") {
            payload = await context.json();
          }
        } catch {
          // ignore parse failures
        }
      }

      if (pwError || payload?.error) {
        toast.error(
          payload?.error ||
            "Staff profile saved, but password was not changed"
        );
        await fetchStaff();
        clearPasswordFields();
        setSaving(false);
        setIsEditing(false);
        return;
      }
    }

    // Refetch to update staffRooms display
    await fetchStaff();
    clearPasswordFields();

    toast.success(
      wantsPasswordChange
        ? "Staff and login password updated successfully"
        : "Staff updated successfully"
    );
    setSaving(false);
    setIsEditing(false);
  };

  const handleDelete = async () => {
    if (!id) return;

    const { error } = await supabase.from("staff").delete().eq("id", id);

    if (error) {
      toast.error("Failed to delete staff");
      return;
    }

    toast.success("Staff deleted successfully");
    navigate("/staff");
  };

  const handleCancelEdit = () => {
    if (staff) {
      setFormData({
        name: staff.name || "",
        email: staff.email || "",
        phone_number: staff.phone_number || "",
        date_of_birth: staff.date_of_birth || "",
        gender: staff.gender || "",
        address: staff.address || "",
        role: staff.role || "teacher",
        status: staff.status || "active",
        joining_date: staff.joining_date || "",
        photo_url: staff.photo_url || "",
      });
      setSelectedClasses(staff.class_category || []);
    }
    clearPasswordFields();
    setIsEditing(false);
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "-";
    try {
      return format(new Date(dateStr), "dd MMMM yyyy");
    } catch {
      return dateStr;
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n.charAt(0))
      .join("")
      .toUpperCase()
      .slice(0, 3);
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/staff")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="text-2xl font-bold">Staff Profile</h1>
        </div>

        {/* Profile Header Card */}
        <Card>
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row gap-6">
              {/* Avatar Section */}
              <div className="flex flex-col items-center gap-3">
                <div className="relative">
                  <Avatar className="h-32 w-32 bg-primary/20">
                    <AvatarImage src={formData.photo_url} />
                    <AvatarFallback className="text-3xl font-bold text-primary bg-primary/20">
                      {getInitials(formData.name || "S")}
                    </AvatarFallback>
                  </Avatar>
                  {isEditing && (
                    <div className="absolute bottom-0 right-0">
                      <Input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                        id="photo-upload"
                        disabled={uploading}
                      />
                      <Label htmlFor="photo-upload">
                        <div className="h-8 w-8 bg-primary rounded-full flex items-center justify-center cursor-pointer hover:bg-primary/90">
                          <Upload className="h-4 w-4 text-primary-foreground" />
                        </div>
                      </Label>
                    </div>
                  )}
                </div>
                <div className="text-center">
                  <h2 className="text-xl font-semibold">{formData.name}</h2>
                  <p className="text-muted-foreground">{roleLabels[formData.role] || formData.role}</p>
                  <Badge
                    className={`mt-2 ${formData.status === "active" ? "bg-green-500 hover:bg-green-600" : "bg-gray-400"}`}
                  >
                    {formData.status === "active" ? "Active" : "Inactive"}
                  </Badge>
                </div>
              </div>

              {/* Quick Info Cards */}
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex items-center gap-3 p-4 border rounded-lg">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <User className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm text-primary font-medium">Gender</p>
                    <p className="font-semibold capitalize">{formData.gender || "-"}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-4 border rounded-lg">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Calendar className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm text-primary font-medium">Date of Birth</p>
                    <p className="font-semibold">{formatDate(formData.date_of_birth)}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-4 border rounded-lg">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Briefcase className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm text-primary font-medium">Employee Code</p>
                    <p className="font-semibold">{staff?.employee_code || "-"}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 p-4 border rounded-lg">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Building2 className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm text-primary font-medium">Class</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {selectedClasses.length > 0 ? (
                        selectedClasses.map((cat) => (
                          <Badge key={cat} className={cn("text-xs", classCategoryColors[cat] || "bg-muted text-muted-foreground")}>
                            {cat}
                          </Badge>
                        ))
                      ) : (
                        <span className="font-semibold">-</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-2">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" size="sm">
                      <Trash2 className="h-4 w-4 mr-2" />
                      Delete
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete Staff Member</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to delete this staff member? This action cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Staff Information Section */}
        <Card>
          <CardHeader className="bg-primary/5 border-b flex flex-row items-center justify-between">
            <CardTitle className="text-primary flex items-center gap-2">
              <User className="h-5 w-5" />
              Staff Information
            </CardTitle>
            {!isEditing ? (
              <Button onClick={() => setIsEditing(true)} className="bg-primary">
                <Pencil className="h-4 w-4 mr-2" />
                Edit
              </Button>
            ) : (
              <div className="flex gap-2">
                <Button variant="outline" onClick={handleCancelEdit}>
                  <X className="h-4 w-4 mr-2" />
                  Cancel
                </Button>
                <Button onClick={handleSave} disabled={saving}>
                  <Save className="h-4 w-4 mr-2" />
                  {saving ? "Saving..." : "Save"}
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y">
              {/* Name */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Name</div>
                <div className="md:col-span-2">
                  {isEditing ? (
                    <Input
                      value={formData.name}
                      onChange={(e) => handleInputChange("name", e.target.value)}
                    />
                  ) : (
                    <span className="font-medium">{formData.name}</span>
                  )}
                </div>
              </div>

              {/* Birth Date */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Birth Date</div>
                <div className="md:col-span-2">
                  {isEditing ? (
                    <Input
                      type="date"
                      value={formData.date_of_birth}
                      onChange={(e) => handleInputChange("date_of_birth", e.target.value)}
                    />
                  ) : (
                    <span className="font-medium">{formatDate(formData.date_of_birth)}</span>
                  )}
                </div>
              </div>

              {/* Gender */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Gender</div>
                <div className="md:col-span-2">
                  {isEditing ? (
                    <Select
                      value={formData.gender}
                      onValueChange={(value) => handleInputChange("gender", value)}
                    >
                      <SelectTrigger className="w-full md:w-48">
                        <SelectValue placeholder="Select gender" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <span className="font-medium capitalize">{formData.gender || "-"}</span>
                  )}
                </div>
              </div>

              {/* Email */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Email</div>
                <div className="md:col-span-2">
                  {isEditing ? (
                    <Input
                      type="email"
                      value={formData.email}
                      onChange={(e) => handleInputChange("email", e.target.value)}
                    />
                  ) : (
                    <span className="font-medium">{formData.email || "-"}</span>
                  )}
                </div>
              </div>

              {/* Login password — super_admin only; leave blank to keep existing password */}
              {isSuperAdmin && isEditing && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                    <div className="text-muted-foreground">New Login Password</div>
                    <div className="md:col-span-2 space-y-1">
                      <div className="relative">
                        <Input
                          type={showPassword ? "text" : "password"}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Leave blank to keep current password"
                          autoComplete="new-password"
                          className="pr-10"
                        />
                        <button
                          type="button"
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? "Hide password" : "Show password"}
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Only fill this to change the login password. Existing password is kept if left empty.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                    <div className="text-muted-foreground">Confirm Password</div>
                    <div className="md:col-span-2">
                      <Input
                        type={showPassword ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm new password"
                        autoComplete="new-password"
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Phone Number */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Phone Number</div>
                <div className="md:col-span-2">
                  {isEditing ? (
                    <Input
                      value={formData.phone_number}
                      onChange={(e) => handleInputChange("phone_number", e.target.value)}
                    />
                  ) : (
                    <span className="font-medium">{formData.phone_number || "-"}</span>
                  )}
                </div>
              </div>

              {/* Address */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Address</div>
                <div className="md:col-span-2">
                  {isEditing ? (
                    <Textarea
                      value={formData.address}
                      onChange={(e) => handleInputChange("address", e.target.value)}
                      rows={2}
                    />
                  ) : (
                    <span className="font-medium">{formData.address || "-"}</span>
                  )}
                </div>
              </div>

              {/* Role */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Role</div>
                <div className="md:col-span-2">
                  {isEditing ? (
                    <Select
                      value={formData.role}
                      onValueChange={(value) => handleInputChange("role", value)}
                    >
                      <SelectTrigger className="w-full md:w-48">
                        <SelectValue placeholder="Select role" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="super_admin">Super Admin</SelectItem>
                        <SelectItem value="administrator">Administrator</SelectItem>
                        <SelectItem value="teacher">Teacher</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <span className="font-medium">{roleLabels[formData.role] || formData.role}</span>
                  )}
                </div>
              </div>

              {/* Status */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Status</div>
                <div className="md:col-span-2">
                  {isEditing ? (
                    <Select
                      value={formData.status}
                      onValueChange={(value) => handleInputChange("status", value)}
                    >
                      <SelectTrigger className="w-full md:w-48">
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="inactive">Inactive</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <Badge className={formData.status === "active" ? "bg-green-500" : "bg-gray-400"}>
                      {formData.status === "active" ? "Active" : "Inactive"}
                    </Badge>
                  )}
                </div>
              </div>

              {/* Joining Date */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Joining Date</div>
                <div className="md:col-span-2">
                  {isEditing ? (
                    <Input
                      type="date"
                      value={formData.joining_date}
                      onChange={(e) => handleInputChange("joining_date", e.target.value)}
                    />
                  ) : (
                    <span className="font-medium">{formatDate(formData.joining_date)}</span>
                  )}
                </div>
              </div>

              {/* Employee Code */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Employee Code</div>
                <div className="md:col-span-2">
                  <span className="font-medium">{staff?.employee_code || "-"}</span>
                </div>
              </div>

              {/* Class - multi-select */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Class</div>
                <div className="md:col-span-2">
                  {isEditing ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-2 mb-2">
                        {selectedClasses.map((cat) => (
                          <Badge key={cat} variant="secondary" className="gap-1">
                            {cat}
                            <button type="button" onClick={() => handleClassToggle(cat)}>
                              <X className="h-3 w-3" />
                            </button>
                          </Badge>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        {CLASS_CATEGORIES.map((cat) => (
                          <div key={cat} className="flex items-center space-x-2">
                            <Checkbox
                              id={`profile-class-${cat}`}
                              checked={selectedClasses.includes(cat)}
                              onCheckedChange={() => handleClassToggle(cat)}
                            />
                            <Label htmlFor={`profile-class-${cat}`} className="text-sm cursor-pointer">
                              {cat}
                            </Label>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {selectedClasses.length > 0 ? (
                        selectedClasses.map((cat) => (
                          <Badge key={cat} className={cn("text-xs", classCategoryColors[cat] || "bg-muted text-muted-foreground")}>
                            {cat}
                          </Badge>
                        ))
                      ) : (
                        <span className="font-medium">-</span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Rooms - filtered by selected classes */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Assigned Rooms</div>
                <div className="md:col-span-2">
                  {isEditing ? (
                    <>
                      <p className="text-xs text-muted-foreground mb-2">
                        Rooms are filtered by selected classes. You can manually adjust below.
                      </p>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                        {classRooms.map((room) => (
                          <div key={room.id} className="flex items-center space-x-2">
                            <Checkbox
                              id={`room-${room.id}`}
                              checked={selectedRoomIds.includes(room.id)}
                              onCheckedChange={() => handleRoomToggle(room.id)}
                            />
                            <Label htmlFor={`room-${room.id}`} className="text-sm cursor-pointer">
                              {room.name}
                            </Label>
                          </div>
                        ))}
                        {classRooms.length === 0 && (
                          <p className="text-muted-foreground text-sm">
                            {selectedClasses.length === 0 ? "Select a class first" : "No rooms available"}
                          </p>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {staffRooms.length > 0 ? (
                        staffRooms.map((room) => (
                          <Badge key={room.id} variant="secondary">
                            {room.name}
                          </Badge>
                        ))
                      ) : (
                        <span className="font-medium">-</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
