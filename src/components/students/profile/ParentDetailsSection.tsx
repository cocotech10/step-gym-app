import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { ChevronDown, ChevronUp, Edit, Plus, Save, X } from "lucide-react";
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
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { supabase } from "@/integrations/supabase/client";
import { ParentDetails } from "@/types/database";
import { useToast } from "@/hooks/use-toast";

const parentSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  phone_number: z.string().optional(),
});

interface ParentDetailsSectionProps {
  studentId: string;
}

export function ParentDetailsSection({ studentId }: ParentDetailsSectionProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [parents, setParents] = useState<ParentDetails[]>([]);
  const [editingParent, setEditingParent] = useState<"mother" | "father" | null>(null);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const motherForm = useForm({
    resolver: zodResolver(parentSchema),
    defaultValues: { name: "", email: "", phone_number: "" },
  });

  const fatherForm = useForm({
    resolver: zodResolver(parentSchema),
    defaultValues: { name: "", email: "", phone_number: "" },
  });

  const fetchParents = async () => {
    const { data } = await supabase
      .from("parent_details")
      .select("*")
      .eq("student_id", studentId);
    
    if (data) {
      setParents(data as ParentDetails[]);
      const mother = data.find(p => p.parent_type === "mother");
      const father = data.find(p => p.parent_type === "father");
      
      if (mother) {
        motherForm.reset({
          name: mother.name,
          email: mother.email || "",
          phone_number: mother.phone_number || "",
        });
      }
      if (father) {
        fatherForm.reset({
          name: father.name,
          email: father.email || "",
          phone_number: father.phone_number || "",
        });
      }
    }
  };

  useEffect(() => {
    fetchParents();
  }, [studentId]);

  const mother = parents.find(p => p.parent_type === "mother");
  const father = parents.find(p => p.parent_type === "father");

  async function onSubmit(type: "mother" | "father", data: z.infer<typeof parentSchema>) {
    setLoading(true);
    try {
      const existing = parents.find(p => p.parent_type === type);
      
      if (existing) {
        await supabase
          .from("parent_details")
          .update({
            name: data.name,
            email: data.email || null,
            phone_number: data.phone_number || null,
          })
          .eq("id", existing.id);
      } else {
        await supabase.from("parent_details").insert({
          student_id: studentId,
          parent_type: type,
          name: data.name,
          email: data.email || null,
          phone_number: data.phone_number || null,
        });
      }

      toast({ title: `${type === "mother" ? "Mother" : "Father"}'s details saved` });
      setEditingParent(null);
      fetchParents();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  const ParentCard = ({ 
    type, 
    parent, 
    form 
  }: { 
    type: "mother" | "father"; 
    parent: ParentDetails | undefined;
    form: any;
  }) => (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-4">
        <h4 className="font-medium capitalize">{type}'s Details</h4>
        {editingParent !== type && (
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setEditingParent(type)}
          >
            {parent ? <Edit className="h-4 w-4 mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
            {parent ? "Edit" : "Add"}
          </Button>
        )}
      </div>

      {editingParent === type ? (
        <Form {...form}>
          <form onSubmit={form.handleSubmit((data: z.infer<typeof parentSchema>) => onSubmit(type, data))} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name *</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input type="email" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="phone_number"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone Number</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex gap-2">
              <Button type="submit" disabled={loading}>
                <Save className="h-4 w-4 mr-2" />
                Save
              </Button>
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setEditingParent(null)}
              >
                Cancel
              </Button>
            </div>
          </form>
        </Form>
      ) : parent ? (
        <div className="space-y-2">
          <div>
            <p className="text-sm text-muted-foreground">Name</p>
            <p>{parent.name}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Email</p>
            <p>{parent.email || "-"}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Phone</p>
            <p>{parent.phone_number || "-"}</p>
          </div>
        </div>
      ) : (
        <p className="text-muted-foreground">No {type}'s details added</p>
      )}
    </Card>
  );

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <Card>
        <CardHeader>
          <CollapsibleTrigger className="flex items-center gap-2 hover:text-primary w-full">
            <CardTitle className="flex-1 text-left">Parent Details</CardTitle>
            {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </CollapsibleTrigger>
        </CardHeader>
        <CollapsibleContent>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ParentCard type="mother" parent={mother} form={motherForm} />
            <ParentCard type="father" parent={father} form={fatherForm} />
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
