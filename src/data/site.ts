export const site = {
  name: "iVector Lab",
  department: "Department of Computer Science and Information Engineering",
  university: "National Dong Hwa University",
  location: "Hualien, Taiwan",
  email: "ivectorjack@gmail.com",
};

export function sitePath(path: string) {
  return path.startsWith("/") && !path.startsWith("//")
    ? (process.env.NEXT_PUBLIC_BASE_PATH ?? "") + path
    : path;
}

export const navigation = [
  { href: "/", label: "Home" },
  { href: "/about/", label: "About" },
  { href: "/research/", label: "Research" },
  { href: "/projects/", label: "Projects" },
  { href: "/people/", label: "People" },
  { href: "/publications/", label: "Publications" },
  { href: "/virtual-lab/", label: "Virtual Lab" },
] as const;
