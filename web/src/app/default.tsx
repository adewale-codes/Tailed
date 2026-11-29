import { notFound } from "next/navigation";

// Required with the @actions slot: the fallback for `children` when Next.js can't match it.
export default function Default() {
  notFound();
}
