import { useState, useRef } from "react";
import { Camera, Trash2, Upload } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface StudentProfilePictureProps {
  studentId: string;
  studentName: string;
  photoUrl: string | null;
  onUpdate: () => void;
}

export function StudentProfilePicture({
  studentId,
  studentName,
  photoUrl,
  onUpdate,
}: StudentProfilePictureProps) {
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith("image/")) {
      toast({
        title: "Error",
        description: "Please select an image file",
        variant: "destructive",
      });
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "Error",
        description: "Image size must be less than 5MB",
        variant: "destructive",
      });
      return;
    }

    setUploading(true);

    try {
      // Delete old photo if exists
      if (photoUrl) {
        const oldPath = photoUrl.split("/student-photos/")[1];
        if (oldPath) {
          await supabase.storage.from("student-photos").remove([oldPath]);
        }
      }

      // Upload new photo
      const fileExt = file.name.split(".").pop();
      const fileName = `${studentId}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("student-photos")
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: urlData } = supabase.storage
        .from("student-photos")
        .getPublicUrl(fileName);

      // Update student record
      const { error: updateError } = await supabase
        .from("students")
        .update({ photo_url: urlData.publicUrl })
        .eq("id", studentId);

      if (updateError) throw updateError;

      toast({ title: "Foto profil berhasil diupload" });
      onUpdate();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleRemovePhoto = async () => {
    if (!photoUrl) return;
    if (!confirm("Apakah Anda yakin ingin menghapus foto profil?")) return;

    setUploading(true);

    try {
      // Delete from storage
      const path = photoUrl.split("/student-photos/")[1];
      if (path) {
        await supabase.storage.from("student-photos").remove([path]);
      }

      // Update student record
      const { error } = await supabase
        .from("students")
        .update({ photo_url: null })
        .eq("id", studentId);

      if (error) throw error;

      toast({ title: "Foto profil berhasil dihapus" });
      onUpdate();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative">
        <Avatar className="h-32 w-32 border-4 border-background shadow-lg">
          <AvatarImage src={photoUrl || undefined} alt={studentName} />
          <AvatarFallback className="text-2xl bg-primary/10 text-primary">
            {getInitials(studentName)}
          </AvatarFallback>
        </Avatar>
        
        {!uploading && (
          <Button
            variant="secondary"
            size="icon"
            className="absolute bottom-0 right-0 rounded-full shadow-md"
            onClick={() => fileInputRef.current?.click()}
          >
            <Camera className="h-4 w-4" />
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

      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          <Upload className="h-4 w-4 mr-2" />
          {uploading ? "Uploading..." : photoUrl ? "Ganti Foto" : "Upload Foto"}
        </Button>
        
        {photoUrl && (
          <Button
            variant="destructive"
            size="sm"
            onClick={handleRemovePhoto}
            disabled={uploading}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Hapus
          </Button>
        )}
      </div>
    </div>
  );
}
