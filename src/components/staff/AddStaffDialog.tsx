import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { Room } from "@/types/database";
import { toast } from "sonner";
import { Eye, EyeOff, X } from "lucide-react";

const CLASS_CATEGORIES = ["BABY", "TODDLER", "KIDS", "PRETEEN", "PRIVATE"] as const;

interface AddStaffDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rooms: Room[];
  onSuccess: () => void;
}

export function AddStaffDialog({
  open,
  onOpenChange,
  rooms,
  onSuccess,
}: AddStaffDialogProps) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    phone_number: "",
    role: "teacher",
    status: "active",
    joining_date: new Date().toISOString().split("T")[0],
  });
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>([]);
  const [showPassword, setShowPassword] = useState(false);

  // Rooms filtered by the selected classes
  const classRooms = selectedClasses.length > 0
    ? rooms.filter((r) => selectedClasses.some((cat) => r.name.startsWith(cat + " ")))
    : rooms;

  const handleClassToggle = (cat: string) => {
    setSelectedClasses((prev) => {
      const newClasses = prev.includes(cat)
        ? prev.filter((c) => c !== cat)
        : [...prev, cat];
      
      // Auto-select rooms for new classes, remove rooms from removed classes
      const autoRooms = rooms
        .filter((r) => newClasses.some((c) => r.name.startsWith(c + " ")))
        .map((r) => r.id);
      setSelectedRoomIds(autoRooms);
      
      return newClasses;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error("Name is required");
      return;
    }

    if (formData.password && !formData.email) {
      toast.error("Email is required when setting a password");
      return;
    }

    if (formData.password && formData.password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }

    setLoading(true);

    if (formData.email && formData.password) {
      const { data: authResult, error: authError } = await supabase.functions.invoke(
        "create-staff-user",
        {
          body: { email: formData.email, password: formData.password },
        }
      );

      if (authError || authResult?.error) {
        toast.error(authResult?.error || authError?.message || "Failed to create user account");
        setLoading(false);
        return;
      }
    }

    const { data: staffData, error: staffError } = await supabase
      .from("staff")
      .insert({
        name: formData.name,
        email: formData.email || null,
        phone_number: formData.phone_number || null,
        role: formData.role,
        status: formData.status,
        joining_date: formData.joining_date || null,
        class_category: selectedClasses.length > 0 ? selectedClasses : null,
      })
      .select()
      .single();

    if (staffError) {
      toast.error("Failed to add staff");
      setLoading(false);
      return;
    }

    if (selectedRoomIds.length > 0 && staffData) {
      const roomInserts = selectedRoomIds.map((roomId) => ({
        staff_id: staffData.id,
        room_id: roomId,
      }));
      await supabase.from("staff_rooms").insert(roomInserts);
    }

    toast.success(
      formData.password
        ? "Staff added successfully with login access"
        : "Staff added successfully"
    );
    setFormData({
      name: "",
      email: "",
      password: "",
      phone_number: "",
      role: "teacher",
      status: "active",
      joining_date: new Date().toISOString().split("T")[0],
    });
    setSelectedClasses([]);
    setSelectedRoomIds([]);
    setLoading(false);
    onOpenChange(false);
    onSuccess();
  };

  const handleRoomToggle = (roomId: string) => {
    setSelectedRoomIds((prev) =>
      prev.includes(roomId)
        ? prev.filter((id) => id !== roomId)
        : [...prev, roomId]
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add New Staff</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Name *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, name: e.target.value }))
              }
              placeholder="Enter staff name"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={formData.email}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, email: e.target.value }))
              }
              placeholder="Enter email"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password (for login access)</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                value={formData.password}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, password: e.target.value }))
                }
                placeholder="Enter password (min 6 characters)"
                className="pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <Eye className="h-4 w-4 text-muted-foreground" />
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Leave empty if this staff member doesn't need login access
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Phone Number</Label>
            <Input
              id="phone"
              value={formData.phone_number}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, phone_number: e.target.value }))
              }
              placeholder="Enter phone number"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="role">Role</Label>
            <Select
              value={formData.role}
              onValueChange={(value) =>
                setFormData((prev) => ({ ...prev, role: value }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="super_admin">Super Admin</SelectItem>
                <SelectItem value="administrator">Administrator</SelectItem>
                <SelectItem value="teacher">Teacher</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="status">Status</Label>
            <Select
              value={formData.status}
              onValueChange={(value) =>
                setFormData((prev) => ({ ...prev, status: value }))
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="joining_date">Joining Date</Label>
            <Input
              id="joining_date"
              type="date"
              value={formData.joining_date}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, joining_date: e.target.value }))
              }
            />
          </div>

          {/* Classes - multi-select */}
          <div className="space-y-2">
            <Label>Class</Label>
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
            <div className="grid grid-cols-2 gap-2 border rounded-md p-2">
              {CLASS_CATEGORIES.map((cat) => (
                <div key={cat} className="flex items-center space-x-2">
                  <Checkbox
                    id={`add-class-${cat}`}
                    checked={selectedClasses.includes(cat)}
                    onCheckedChange={() => handleClassToggle(cat)}
                  />
                  <Label htmlFor={`add-class-${cat}`} className="text-sm cursor-pointer">
                    {cat}
                  </Label>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Selecting classes auto-assigns their rooms. You can adjust rooms below.
            </p>
          </div>

          {/* Rooms - filtered by selected classes */}
          <div className="space-y-2">
            <Label>Assign to Rooms</Label>
            <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto border rounded-md p-2">
              {classRooms.map((room) => (
                <div key={room.id} className="flex items-center space-x-2">
                  <Checkbox
                    id={`add-room-${room.id}`}
                    checked={selectedRoomIds.includes(room.id)}
                    onCheckedChange={() => handleRoomToggle(room.id)}
                  />
                  <Label htmlFor={`add-room-${room.id}`} className="text-sm cursor-pointer">
                    {room.name}
                  </Label>
                </div>
              ))}
              {classRooms.length === 0 && (
                <p className="text-muted-foreground text-sm col-span-2">
                  {selectedClasses.length === 0 ? "Select a class first" : "No rooms available"}
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Adding..." : "Add Staff"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
