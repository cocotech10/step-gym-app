import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { ChevronDown, ChevronUp, Edit, Save, X, Camera, Upload, Trash2, User, Calendar, Hash, Building } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { Student, Room } from "@/types/database";
import { useToast } from "@/hooks/use-toast";

const formSchema = z.object({
  student_name: z.string().min(1, "Required"),
  preferred_name: z.string().optional(),
  date_of_birth: z.string().optional(),
  gender: z.enum(["male", "female"]).optional(),
  room_id: z.string().optional(),
  status: z.enum(["active", "inactive", "on_hold"]),
});

interface StudentInfoSectionProps {
  student: Student;
  rooms: Room[];
  onUpdate: () => void;
}

function calculateAge(dateOfBirth: string): string {
  const birth = new Date(dateOfBirth);
  const today = new Date();
  let years = today.getFullYear() - birth.getFullYear();
  let months = today.getMonth() - birth.getMonth();
  
  if (months < 0) {
    years--;
    months += 12;
  }
  
  if (today.getDate() < birth.getDate()) {
    months--;
    if (months < 0) {
      years--;
      months += 12;
    }
  }
  
  return `${years} year ${months} month`;
}

function InfoCard({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-center gap-4 p-4 border rounded-lg bg-card">
      <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10">
        <Icon className="w-6 h-6 text-primary" />
      </div>
      <div>
        <p className="text-sm font-medium text-primary">{label}</p>
        <p className="text-sm text-foreground">{value}</p>
      </div>
    </div>
  );
}

export function StudentInfoSection({ student, rooms, onUpdate }: StudentInfoSectionProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      student_name: student.student_name,
      preferred_name: student.preferred_name || "",
      date_of_birth: student.date_of_birth || "",
      gender: student.gender || undefined,
      room_id: student.room_id || undefined,
      status: student.status,
    },
  });

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const getStatusVariant = (status: string) => {
    switch (status) {
      case "active":
        return "default";
      case "inactive":
        return "secondary";
      case "on_hold":
        return "outline";
      default:
        return "default";
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast({ title: "Error", description: "Please select an image file", variant: "destructive" });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "Error", description: "Image size must be less than 5MB", variant: "destructive" });
      return;
    }

    setUploading(true);

    try {
      if (student.photo_url) {
        const oldPath = student.photo_url.split("/student-photos/")[1];
        if (oldPath) {
          await supabase.storage.from("student-photos").remove([oldPath]);
        }
      }

      const fileExt = file.name.split(".").pop();
      const fileName = `${student.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("student-photos")
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("student-photos")
        .getPublicUrl(fileName);

      const { error: updateError } = await supabase
        .from("students")
        .update({ photo_url: urlData.publicUrl })
        .eq("id", student.id);

      if (updateError) throw updateError;

      toast({ title: "Foto profil berhasil diupload" });
      onUpdate();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemovePhoto = async () => {
    if (!student.photo_url) return;
    if (!confirm("Apakah Anda yakin ingin menghapus foto profil?")) return;

    setUploading(true);

    try {
      const path = student.photo_url.split("/student-photos/")[1];
      if (path) {
        await supabase.storage.from("student-photos").remove([path]);
      }

      const { error } = await supabase
        .from("students")
        .update({ photo_url: null })
        .eq("id", student.id);

      if (error) throw error;

      toast({ title: "Foto profil berhasil dihapus" });
      onUpdate();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  async function onSubmit(data: z.infer<typeof formSchema>) {
    setLoading(true);
    try {
      const { error } = await supabase
        .from("students")
        .update({
          student_name: data.student_name,
          preferred_name: data.preferred_name || null,
          date_of_birth: data.date_of_birth || null,
          gender: data.gender || null,
          room_id: data.room_id || null,
          status: data.status,
        })
        .eq("id", student.id);

      if (error) throw error;

      toast({ title: "Student updated successfully" });
      setIsEditing(false);
      onUpdate();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  const formatDateOfBirth = () => {
    if (!student.date_of_birth) return "-";
    const date = new Date(student.date_of_birth);
    const formatted = date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    const age = calculateAge(student.date_of_birth);
    return `${formatted} (${age})`;
  };

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CollapsibleTrigger className="flex items-center gap-2 hover:text-primary">
            <CardTitle>Student Information</CardTitle>
            {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </CollapsibleTrigger>
          {!isEditing ? (
            <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
              <Edit className="h-4 w-4 mr-2" />
              Edit
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setIsEditing(false)}>
              <X className="h-4 w-4 mr-2" />
              Cancel
            </Button>
          )}
        </CardHeader>
        <CollapsibleContent>
          <CardContent>
            {isEditing ? (
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  {/* Profile Picture Section in Edit Mode */}
                  <div className="flex flex-col items-center pb-6 border-b">
                    <div className="relative">
                      <Avatar className="h-32 w-32 border-4 border-primary/30">
                        <AvatarImage src={student.photo_url || undefined} alt={student.student_name} />
                        <AvatarFallback className="text-2xl bg-primary/10 text-primary">
                          {getInitials(student.student_name)}
                        </AvatarFallback>
                      </Avatar>
                      
                      {!uploading && (
                        <Button
                          type="button"
                          variant="default"
                          size="icon"
                          className="absolute bottom-0 right-0 rounded-full shadow-md h-10 w-10"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <Camera className="h-5 w-5" />
                        </Button>
                      )}
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleFileSelect}
                      disabled={uploading}
                    />

                    <div className="flex gap-2 mt-4">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading}
                      >
                        <Upload className="h-4 w-4 mr-2" />
                        {uploading ? "Uploading..." : "Upload Foto"}
                      </Button>
                      
                      {student.photo_url && (
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={handleRemovePhoto}
                          disabled={uploading}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="student_name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Student Name *</FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="preferred_name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Preferred Name</FormLabel>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="date_of_birth"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Date of Birth</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="gender"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Gender</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select gender" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="male">Male</SelectItem>
                              <SelectItem value="female">Female</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="room_id"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Room</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select room" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {rooms.map((room) => (
                                <SelectItem key={room.id} value={room.id}>
                                  {room.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="status"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Status *</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="active">Active</SelectItem>
                              <SelectItem value="inactive">Inactive</SelectItem>
                              <SelectItem value="on_hold">On Hold</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div>
                    <Button type="submit" disabled={loading}>
                      <Save className="h-4 w-4 mr-2" />
                      {loading ? "Saving..." : "Save Changes"}
                    </Button>
                  </div>
                </form>
              </Form>
            ) : (
              <div className="flex flex-col md:flex-row gap-8">
                {/* Left Section - Profile Picture, Name, Status */}
                <div className="flex flex-col items-center md:items-start">
                  <div className="relative">
                    <Avatar className="h-36 w-36 border-4 border-primary/30">
                      <AvatarImage src={student.photo_url || undefined} alt={student.student_name} />
                      <AvatarFallback className="text-3xl bg-primary/10 text-primary">
                        {getInitials(student.student_name)}
                      </AvatarFallback>
                    </Avatar>
                    
                    <Button
                      variant="default"
                      size="icon"
                      className="absolute bottom-0 right-0 rounded-full shadow-md h-10 w-10"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                    >
                      <Camera className="h-5 w-5" />
                    </Button>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileSelect}
                    disabled={uploading}
                  />

                  <h3 className="mt-4 text-lg font-semibold text-foreground">{student.student_name}</h3>
                  
                  <Badge 
                    variant={getStatusVariant(student.status)} 
                    className="mt-2 capitalize"
                  >
                    {student.status.replace("_", " ")}
                  </Badge>

                  {student.photo_url && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleRemovePhoto}
                      disabled={uploading}
                      className="mt-2 text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4 mr-1" />
                      Remove Photo
                    </Button>
                  )}
                </div>

                {/* Right Section - Info Cards Grid */}
                <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <InfoCard 
                    icon={User} 
                    label="Gender" 
                    value={student.gender ? student.gender.charAt(0).toUpperCase() + student.gender.slice(1) : "-"} 
                  />
                  <InfoCard 
                    icon={Calendar} 
                    label="Date Of Birth" 
                    value={formatDateOfBirth()} 
                  />
                  <InfoCard 
                    icon={Hash} 
                    label="Admission Number" 
                    value={student.admission_number || "-"} 
                  />
                  <InfoCard 
                    icon={Building} 
                    label="Room" 
                    value={student.room?.name || "-"} 
                  />
                </div>
              </div>
            )}
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
