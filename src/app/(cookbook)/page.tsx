import ChefWelcome from "@/components/cookbook/ChefWelcome";

/** From md up, the chef's welcome beside the list; below md the list shows alone, with the welcome in it. */
export default function Home() {
  return (
    <div className="flex min-h-[calc(100dvh-6rem)] items-center justify-center pb-16">
      <ChefWelcome />
    </div>
  );
}
