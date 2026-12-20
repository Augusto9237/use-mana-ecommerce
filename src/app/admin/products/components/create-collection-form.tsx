"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { createCollection } from "@/actions/create-collection";
import {
  type CreateCollectionSchema,
  createCollectionSchema,
} from "@/actions/create-collection/schema";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { generateSlug } from "@/lib/slug-generator";

interface CreateCollectionFormProps {
  trigger?: React.ReactNode;
  onSuccess?: (collection: { id: string; name: string; slug: string }) => void;
}

export function CreateCollectionForm({
  trigger,
  onSuccess,
}: CreateCollectionFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const form = useForm<CreateCollectionSchema>({
    resolver: zodResolver(createCollectionSchema),
    defaultValues: {
      name: "",
      slug: "",
    },
  });

  async function onSubmit(data: CreateCollectionSchema) {
    setIsLoading(true);
    try {
      const created = await createCollection(data);
      toast.success("Coleção criada com sucesso!");
      form.reset();
      setOpen(false);
      onSuccess?.(created);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Erro ao criar coleção";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button type="button" className="max-sm:size-8">
            <Plus />
            <span className="max-sm:hidden">Nova coleção</span>
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="min-w-lg max-sm:min-w-sm">
        <DialogHeader>
          <DialogTitle>Criar Coleção</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={(event) => {
              event.stopPropagation();
              void form.handleSubmit(onSubmit)(event);
            }}
            className="space-y-6"
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome da Coleção</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Ex: Verão 2026"
                      disabled={isLoading}
                      {...field}
                      onChange={(event) => {
                        field.onChange(event);
                        form.setValue("slug", generateSlug(event.target.value), {
                          shouldDirty: true,
                          shouldValidate: true,
                        });
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="slug"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Slug</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Ex: verao-2026"
                      disabled
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? "Criando..." : "Criar Coleção"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
