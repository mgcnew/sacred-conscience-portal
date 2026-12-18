# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Membros e consagrados**: quem já participa do templo. Se inscrevem em cerimônias, preenchem a anamnese, leem a biblioteca (EPUB/PDF), registram insights e conversam com o Guardião das Visões.
- **Pessoas chegando agora**: primeiro contato com o templo, ainda conhecendo as medicinas e as cerimônias.
- **Equipe e administração**: organizam cerimônias, participantes, lista de espera, finanças e permissões.

O uso acontece principalmente no celular, com o portal instalado como app (PWA).

## Product Purpose

Portal do templo Consciência Divinal: o lugar onde a comunidade se inscreve em medicinas e cerimônias sagradas, cuida da própria segurança (anamnese, emergência), estuda (cursos, estudos, biblioteca) e acompanha a própria caminhada (histórico, insights, partilhas). Sucesso é o membro achar o que precisa sem atrito e sentir que está no templo, não num sistema genérico.

## Positioning

É o portal de um templo específico, com seus guardiões, sua liderança e sua voz. O que um portal genérico não pode copiar é a presença do templo: o emblema, o Guardião das Visões e o tom acolhedor da casa.

## Operating Context

- Login só com Google; recuperação de acesso por email.
- Depois do primeiro login, o perfil é completado num modal (CompleteProfileModal).
- Tema claro e escuro; a tela de login segue o tema do sistema.
- Liderança contatada por WhatsApp (Mestre Kenay).

## Capabilities and Constraints

- Stack: Vite, React, TypeScript, Tailwind, shadcn-ui, Supabase.
- Áreas: Cerimônias, Medicinas, Anamnese, Emergência, Cursos, Estudos, Biblioteca/Leitura, Insights, Histórico, Depoimentos/Partilhas, Galeria, Loja, Financeiro, FAQ, Sobre Nós, Guardião das Visões, Admin.
- A identidade é exclusiva do Consciência Divinal. O fluxo white-label descrito em PERSONALIZACAO.md não restringe o design.

## Brand Commitments

- Nome: Consciência Divinal. Subtítulo atual: "Portal de Medicinas e Cerimônias Sagradas".
- **Emblema dos quatro guardiões** (`public/emblema.png`, fonte em `assets-fonte/emblema-guardioes.png`): a árvore da vida com lobo, dragão, fênix e leão. É o único elemento intocável e continua sendo o símbolo do templo.
- Cores, tipografia, a frase do chá e o resto da linguagem visual podem ser repensados.
- Direção escolhida em dez. 2026: o padrão de app, claro e limpo, executado sem ironia, com o acabamento de Headspace e Calm como régua de qualidade. Isso foi preferido a mundos visuais temáticos (livro de cantos, fogueira).

## Evidence on Hand

- Emblema em PNG e ícones PWA derivados dele em `public/`.
- Não há fotos de cerimônias, depoimentos aprovados para uso visual ou textos institucionais confirmados para a tela de login; não inventar.

## Product Principles

1. O templo antes do sistema: cada tela deve parecer da casa, não de um template.
2. Segurança e clareza em primeiro lugar onde há risco (anamnese, emergência, medicinas).
3. Celular primeiro: a experiência principal é no bolso, como app instalado.
4. Acolher quem chega e servir quem já é da casa, com a mesma identidade.

## Accessibility & Inclusion

Contraste de texto de pelo menos 4,5:1 nos dois temas (o código já documenta ajustes com essa meta).
