import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Edit, Save, X, Camera, Trash2, Users, Cake, ClipboardList, Hash, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ImageCropDialog } from "@/components/ui/image-crop-dialog";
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

export function StudentInfoSection({ student, rooms, onUpdate }: StudentInfoSectionProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [cropDialogOpen, setCropDialogOpen] = useState(false);
  const [selectedImageSrc, setSelectedImageSrc] = useState<string>("");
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
      .slice(0, 3);
  };

  const calculateAge = (dob: string) => {
    const birthDate = new Date(dob);
    const today = new Date();
    let years = today.getFullYear() - birthDate.getFullYear();
    let months = today.getMonth() - birthDate.getMonth();
    
    if (months < 0) {
      years--;
      months += 12;
    }
    
    if (today.getDate() < birthDate.getDate()) {
      months--;
      if (months < 0) {
        years--;
        months += 12;
      }
    }
    
    return `${years} year ${months} month`;
  };

  const formatDateDisplay = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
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

    // Create a URL for the image and open crop dialog
    const imageUrl = URL.createObjectURL(file);
    setSelectedImageSrc(imageUrl);
    setCropDialogOpen(true);
    
    // Reset the file input
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleCropComplete = async (croppedBlob: Blob) => {
    setCropDialogOpen(false);
    setUploading(true);

    try {
      // Remove old photo if exists
      if (student.photo_url) {
        const oldPath = student.photo_url.split("/student-photos/")[1];
        if (oldPath) {
          await supabase.storage.from("student-photos").remove([oldPath]);
        }
      }

      const fileName = `${student.id}/${Date.now()}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from("student-photos")
        .upload(fileName, croppedBlob, {
          contentType: "image/jpeg",
        });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("student-photos")
        .getPublicUrl(fileName);

      const { error: updateError } = await supabase
        .from("students")
        .update({ photo_url: urlData.publicUrl })
        .eq("id", student.id);

      if (updateError) throw updateError;

      toast({ title: "Profile photo uploaded successfully" });
      onUpdate();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setUploading(false);
      // Clean up the object URL
      if (selectedImageSrc) {
        URL.revokeObjectURL(selectedImageSrc);
        setSelectedImageSrc("");
      }
    }
  };

  const handleRemovePhoto = async () => {
    if (!student.photo_url) return;
    if (!confirm("Are you sure you want to remove the profile photo?")) return;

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

      toast({ title: "Profile photo removed successfully" });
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

  const handleCancelEdit = () => {
    form.reset({
      student_name: student.student_name,
      preferred_name: student.preferred_name || "",
      date_of_birth: student.date_of_birth || "",
      gender: student.gender || undefined,
      room_id: student.room_id || undefined,
      status: student.status,
    });
    setIsEditing(false);
  };

  return (
    <div className="space-y-6">
      {/* Profile Header Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-6">
            {/* Avatar Section */}
            <div className="flex flex-col items-center gap-3">
              <div className="relative">
                <Avatar className="h-32 w-32 bg-primary/20">
                  <AvatarImage src={student.photo_url || undefined} alt={student.student_name} />
                  <AvatarFallback className="text-3xl font-bold text-primary bg-primary/20">
                    {getInitials(student.student_name)}
                  </AvatarFallback>
                </Avatar>
                
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileSelect}
                  disabled={uploading}
                />

                {!uploading && (
                  <Button
                    variant="default"
                    size="icon"
                    className="absolute bottom-0 right-0 rounded-full shadow-md h-8 w-8"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Camera className="h-4 w-4" />
                  </Button>
                )}
              </div>
              <div className="text-center">
                <h2 className="text-xl font-semibold">{student.student_name}</h2>
                <Badge
                  className={`mt-2 ${student.status === "active" ? "bg-green-500 hover:bg-green-600" : student.status === "on_hold" ? "bg-yellow-500 hover:bg-yellow-600" : "bg-gray-400"}`}
                >
                  {student.status === "active" ? "Active" : student.status === "on_hold" ? "On Hold" : "Inactive"}
                </Badge>
              </div>
              {student.photo_url && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleRemovePhoto}
                  disabled={uploading}
                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Remove Photo
                </Button>
              )}
            </div>

            {/* Quick Info Cards */}
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-center gap-3 p-4 border rounded-lg">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Users className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-primary font-medium">Gender</p>
                  <p className="font-semibold capitalize">{student.gender || "-"}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-4 border rounded-lg">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Cake className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-primary font-medium">Age</p>
                  <p className="font-semibold">
                    {student.date_of_birth ? calculateAge(student.date_of_birth) : "-"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-4 border rounded-lg">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <ClipboardList className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-primary font-medium">Admission Number</p>
                  <p className="font-semibold">{student.admission_number || "-"}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-4 border rounded-lg">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Hash className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-primary font-medium">Room</p>
                  <p className="font-semibold">{student.room?.name || "-"}</p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Student Information Section */}
      <Card>
        <CardHeader className="bg-primary/5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 md:p-6">
          <CardTitle className="text-primary flex items-center gap-2 text-base md:text-lg">
            <Users className="h-4 w-4 md:h-5 md:w-5" />
            Student Information
          </CardTitle>
          {!isEditing ? (
            <Button onClick={() => setIsEditing(true)} className="bg-primary w-full sm:w-auto" size="sm">
              <Pencil className="h-4 w-4 mr-2" />
              Edit
            </Button>
          ) : (
            <div className="flex gap-2 w-full sm:w-auto">
              <Button variant="outline" onClick={handleCancelEdit} size="sm" className="flex-1 sm:flex-none">
                <X className="h-4 w-4 mr-1 md:mr-2" />
                Cancel
              </Button>
              <Button onClick={form.handleSubmit(onSubmit)} disabled={loading} size="sm" className="flex-1 sm:flex-none">
                <Save className="h-4 w-4 mr-1 md:mr-2" />
                {loading ? "Saving..." : "Save"}
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent className="p-0">
          {isEditing ? (
            <Form {...form}>
              <form className="divide-y">
                {/* Name */}
                <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                  <div className="text-muted-foreground flex items-center">Name</div>
                  <div className="md:col-span-2">
                    <FormField
                      control={form.control}
                      name="student_name"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                {/* Preferred Name */}
                <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                  <div className="text-muted-foreground flex items-center">Preferred Name</div>
                  <div className="md:col-span-2">
                    <FormField
                      control={form.control}
                      name="preferred_name"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                {/* Birth Date */}
                <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                  <div className="text-muted-foreground flex items-center">Birth Date</div>
                  <div className="md:col-span-2">
                    <FormField
                      control={form.control}
                      name="date_of_birth"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Input type="date" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                {/* Gender */}
                <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                  <div className="text-muted-foreground flex items-center">Gender</div>
                  <div className="md:col-span-2">
                    <FormField
                      control={form.control}
                      name="gender"
                      render={({ field }) => (
                        <FormItem>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger className="w-full md:w-48">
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
                  </div>
                </div>

                {/* Room */}
                <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                  <div className="text-muted-foreground flex items-center">Room</div>
                  <div className="md:col-span-2">
                    <FormField
                      control={form.control}
                      name="room_id"
                      render={({ field }) => (
                        <FormItem>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger className="w-full md:w-48">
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
                  </div>
                </div>

                {/* Status */}
                <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                  <div className="text-muted-foreground flex items-center">Status</div>
                  <div className="md:col-span-2">
                    <FormField
                      control={form.control}
                      name="status"
                      render={({ field }) => (
                        <FormItem>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger className="w-full md:w-48">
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
                </div>

                {/* Registration Date */}
                <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                  <div className="text-muted-foreground flex items-center">Registration Date</div>
                  <div className="md:col-span-2">
                    <span className="font-medium">
                      {student.registration_date ? formatDateDisplay(student.registration_date) : "-"}
                    </span>
                  </div>
                </div>

                {/* Admission Number */}
                <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                  <div className="text-muted-foreground flex items-center">Admission Number</div>
                  <div className="md:col-span-2">
                    <span className="font-medium">{student.admission_number || "-"}</span>
                  </div>
                </div>
              </form>
            </Form>
          ) : (
            <div className="divide-y">
              {/* Name */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Name</div>
                <div className="md:col-span-2">
                  <span className="font-medium">{student.student_name}</span>
                </div>
              </div>

              {/* Preferred Name */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Preferred Name</div>
                <div className="md:col-span-2">
                  <span className="font-medium">{student.preferred_name || "-"}</span>
                </div>
              </div>

              {/* Birth Date */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Birth Date</div>
                <div className="md:col-span-2">
                  <span className="font-medium">
                    {student.date_of_birth ? formatDateDisplay(student.date_of_birth) : "-"}
                  </span>
                </div>
              </div>

              {/* Gender */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Gender</div>
                <div className="md:col-span-2">
                  <span className="font-medium capitalize">{student.gender || "-"}</span>
                </div>
              </div>

              {/* Room */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Room</div>
                <div className="md:col-span-2">
                  <span className="font-medium">{student.room?.name || "-"}</span>
                </div>
              </div>

              {/* Status */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Status</div>
                <div className="md:col-span-2">
                  <Badge
                    className={student.status === "active" ? "bg-green-500" : student.status === "on_hold" ? "bg-yellow-500" : "bg-gray-400"}
                  >
                    {student.status === "active" ? "Active" : student.status === "on_hold" ? "On Hold" : "Inactive"}
                  </Badge>
                </div>
              </div>

              {/* Registration Date */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Registration Date</div>
                <div className="md:col-span-2">
                  <span className="font-medium">
                    {student.registration_date ? formatDateDisplay(student.registration_date) : "-"}
                  </span>
                </div>
              </div>

              {/* Admission Number */}
              <div className="grid grid-cols-1 md:grid-cols-3 py-4 px-6">
                <div className="text-muted-foreground">Admission Number</div>
                <div className="md:col-span-2">
                  <span className="font-medium">{student.admission_number || "-"}</span>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Image Crop Dialog */}
      <ImageCropDialog
        open={cropDialogOpen}
        onOpenChange={setCropDialogOpen}
        imageSrc={selectedImageSrc}
        onCropComplete={handleCropComplete}
        aspectRatio={1}
      />
    </div>
  );
}
