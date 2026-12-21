"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { createProduct } from "@/actions/create-product";
import {
  CreateProductSchema,
  createProductSchema,
} from "@/actions/create-product/schema";
import { updateProduct } from "@/actions/update-product";
import { CreateCollectionForm } from "@/app/admin/products/components/create-collection-form";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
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
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { generateSlug } from "@/lib/slug-generator";

interface Product {
  id: string;
  name: string;
  description: string;
  categoryId: string | null;
  collectionId: string | null;
  genderId: string | null;
  slug: string;
}

type Gender = {
  id: string;
  name: string;
  createdAt: Date;
  slug: string;
}

type Collection = {
  id: string;
  name: string;
  createdAt: Date;
  slug: string;
}

interface CreateProductFormProps {
  categories: Array<{ id: string; name: string, imageUrl: string | null }>;
  genders: Gender[];
  collections: Collection[];
  product?: Product;
  trigger?: React.ReactNode;
}

export function CreateProductForm({
  categories,
  product,
  trigger,
  genders,
  collections
}: CreateProductFormProps) {
  const isEditing = !!product;
  const [isLoading, setIsLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const form = useForm<CreateProductSchema>({
    resolver: zodResolver(createProductSchema),
    defaultValues: {
      name: product?.name ?? "",
      description: product?.description ?? "",
      categoryId: product?.categoryId ?? "",
      collectionId: product?.collectionId ?? "",
      genderId: product?.genderId ?? "",
      slug: product?.slug ?? "",
    },
  });

  async function onSubmit(data: CreateProductSchema) {
    setIsLoading(true);
    try {
      if (isEditing) {
        await updateProduct({ id: product.id, ...data });
        toast.success("Produto atualizado com sucesso!");
      } else {
        await createProduct(data);
        toast.success("Produto criado com sucesso!");
        form.reset();
      }
      setOpen(false);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : isEditing
            ? "Erro ao atualizar produto"
            : "Erro ao criar produto";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        {trigger ?? (
          <Button className="max-sm:size-8">
            <Plus />
            <span className="max-sm:hidden">
              Novo produto
            </span>
          </Button>
        )}
      </SheetTrigger>
      <SheetContent className="min-w-lg max-sm:min-w-sm">
        <SheetHeader>
          <SheetTitle>
            {isEditing ? "Editar Produto" : "Criar Produto"}
          </SheetTitle>
        </SheetHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 p-5">
            <FormField
              control={form.control}
              name="categoryId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Categoria</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl className="w-full">
                      <SelectTrigger disabled={isLoading}>
                        <SelectValue placeholder="Selecione uma categoria" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {categories.map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          <Image src={category.imageUrl!} alt={category.name} width={20} height={20} className="rounded-full" /> {category.name}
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
              name="collectionId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Coleção</FormLabel>
                  <div className="flex items-center gap-2">
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <FormControl className="flex-1">
                        <SelectTrigger disabled={isLoading}>
                          <SelectValue placeholder="Selecione uma coleção" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {collections.map((collection) => (
                          <SelectItem key={collection.id} value={collection.id}>
                            {collection.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <CreateCollectionForm
                      onSuccess={(created) => field.onChange(created.id)}
                      trigger={
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          disabled={isLoading}
                          aria-label="Criar nova coleção"
                          title="Nova coleção"
                        >
                          <Plus />
                        </Button>
                      }
                    />
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="genderId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Genero</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl className="w-full">
                      <SelectTrigger disabled={isLoading}>
                        <SelectValue placeholder="Selecione o genero" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {genders.map((gender) => (
                        <SelectItem key={gender.id} value={gender.id}>
                          {gender.name}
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
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome do Produto</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Ex: Fone de Ouvido Bluetooth"
                      disabled={isLoading}
                      onChange={(event) => {
                        field.onChange(event);
                        form.setValue("slug", generateSlug(event.target.value), {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }}
                      value={field.value}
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
                      placeholder="ex-fone-bluetooth"
                      disabled={isLoading}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    URL amigável para o produto (use hífens)
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descrição</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Descreva o produto em detalhes..."
                      disabled={isLoading}
                      rows={4}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Mínimo de 10 caracteres
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <SheetFooter className="p-0">
              <Button type="submit" disabled={isLoading}>
                {isLoading
                  ? isEditing
                    ? "Salvando..."
                    : "Criando..."
                  : isEditing
                    ? "Salvar Alterações"
                    : "Criar Produto"}
              </Button>
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  );
}
