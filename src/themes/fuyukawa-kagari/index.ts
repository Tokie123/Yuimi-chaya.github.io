import { getTheme } from "@/core/themes/registry";

export const fuyukawaKagariTheme = getTheme("fuyukawa-kagari");

export { default as HomePage } from "./elysia/HomePage.astro";
export { default as BlogIndexPage } from "./elysia/BlogIndexPage.astro";
export { default as ArticlePage } from "./elysia/ArticlePage.astro";
export { default as AboutPage } from "./elysia/AboutPage.astro";
export { default as ProjectsPage } from "./elysia/ProjectsPage.astro";
export { default as GamesPage } from "./elysia/GamesPage.astro";
export { default as NotFoundPage } from "./elysia/NotFoundPage.astro";
export { default as ResourcesPage } from "./elysia/ResourcesPage.astro";
