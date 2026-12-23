export default function SectionHeading({ id, title }) {
    return (
        <h2
            id={`${id}-heading`}
            className="text-xl font-semibold tracking-tight text-stone-100"
        >
            {title}
        </h2>
    );
}
