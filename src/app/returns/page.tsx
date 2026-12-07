import {
    ArrowLeft,
    MessageCircle,
    PackageCheck,
    RotateCcw,
    ShieldCheck,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import Footer from "@/components/common/footer";
import { Header } from "@/components/common/header";
import { Button } from "@/components/ui/button";
import { ButtonBack } from "@/components/ui/button-back";

export const metadata: Metadata = {
    title: "Trocas e devoluções | Use Mana",
    description:
        "Saiba como solicitar uma troca ou devolução de um pedido da Use Mana.",
};

const whatsappUrl =
    "https://wa.me/5591993844034?text=Ol%C3%A1%2C%20preciso%20de%20ajuda%20com%20uma%20troca%20ou%20devolu%C3%A7%C3%A3o.";

export default function ReturnsPage() {
    return (
        <>
            <Header />
            <main className="pt-32 pb-16">
                <div className="mx-auto flex max-w-screen-xl w-full flex-col gap-8 px-5">
                    <header className="flex gap-4">
                        <ButtonBack/>
                        <div className="space-y-3">
                            <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
                                Trocas e devoluções
                            </h1>
                            <p className="max-w-2xl text-muted-foreground">
                                Quer trocar uma peça ou devolver seu pedido? Fale com a gente pelo
                                WhatsApp. Vamos orientar você em cada etapa.
                            </p>
                        </div>
                    </header>

                    <section className="grid gap-4 sm:grid-cols-3">
                        <div className="rounded-xl border bg-card p-5">
                            <RotateCcw className="mb-4 size-6 text-primary" aria-hidden="true" />
                            <h2 className="font-semibold">Prazo de 7 dias</h2>
                            <p className="mt-2 text-sm text-muted-foreground">
                                Para compras online, você pode solicitar a devolução em até 7
                                dias corridos após receber o pedido.
                            </p>
                        </div>
                        <div className="rounded-xl border bg-card p-5">
                            <PackageCheck className="mb-4 size-6 text-primary" aria-hidden="true" />
                            <h2 className="font-semibold">Precisa de troca?</h2>
                            <p className="mt-2 text-sm text-muted-foreground">
                                Entre em contato para verificarmos a disponibilidade da peça e
                                combinar a forma de fazer a troca.
                            </p>
                        </div>
                        <div className="rounded-xl border bg-card p-5">
                            <ShieldCheck className="mb-4 size-6 text-primary" aria-hidden="true" />
                            <h2 className="font-semibold">Produto com problema?</h2>
                            <p className="mt-2 text-sm text-muted-foreground">
                                Avise nosso atendimento para receber as orientações. Seus
                                direitos previstos na legislação continuam garantidos.
                            </p>
                        </div>
                    </section>

                    <section className="space-y-5 rounded-xl border bg-card p-6 sm:p-8">
                        <div className="space-y-2">
                            <h2 className="text-xl font-semibold">Como solicitar</h2>
                            <p className="text-sm text-muted-foreground">
                                Envie uma mensagem para nosso atendimento e informe:
                            </p>
                        </div>
                        <ol className="list-inside list-decimal space-y-3 text-sm text-muted-foreground marker:font-semibold marker:text-primary">
                            <li>Seu nome e número do pedido.</li>
                            <li>Se deseja trocar ou devolver e o motivo do contato.</li>
                            <li>
                                Se houver defeito ou avaria, uma breve descrição e, se possível,
                                fotos para ajudar na análise.
                            </li>
                        </ol>
                        <p className="text-sm text-muted-foreground">
                            Nossa equipe responderá com as instruções para o próximo passo.
                            Aguarde as orientações antes de enviar qualquer produto.
                        </p>
                        <Button asChild className="w-full sm:w-fit">
                            <a href={whatsappUrl} target="_blank" rel="noreferrer">
                                <MessageCircle className="size-4" aria-hidden="true" />
                                Solicitar pelo WhatsApp
                            </a>
                        </Button>
                    </section>

                    <section className="space-y-3 text-sm text-muted-foreground">
                        <h2 className="font-semibold text-foreground">
                            Sobre o direito de arrependimento
                        </h2>
                        <p>
                            Nas compras realizadas pela internet, o consumidor pode exercer o
                            direito de arrependimento no prazo legal de 7 dias, contado
                            conforme a legislação aplicável. A solicitação pode ser feita
                            pelo canal de atendimento acima. Essa orientação não limita
                            outros direitos previstos no Código de Defesa do Consumidor,
                            inclusive em casos de produto com defeito.
                        </p>
                        <p>
                            O reembolso é solicitado pelo meio de pagamento utilizado na
                            compra. O prazo para o valor aparecer pode variar conforme o
                            Mercado Pago, o banco ou a administradora do cartão.
                        </p>
                    </section>
                </div>
            </main>
            <Footer />
        </>
    );
}