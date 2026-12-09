// The answers that are also pages of their own (/about, /work, …), so search engines find them.
// The homepage's suggestions ask these; their pages open with the same answer already given.
export const topics = [
	{
		topic: 'about',
		label: 'Over mij',
		question: 'Vertel eens wat over jezelf',
		description:
			'Marc Ruemekorf ontwerpt interfaces en bouwt ze daarna zelf: software developer en UI/UX designer bij Enrise, uit Weesp.',
	},
	{
		topic: 'work',
		label: 'Werk',
		question: 'Laat je werk eens zien',
		description:
			'Websites en platforms die Marc Ruemekorf heeft ontworpen en gebouwd, van Groenergras Hoveniers tot PayIBAN.',
	},
	{
		topic: 'cv',
		label: 'CV',
		question: 'Wat is je achtergrond?',
		description:
			'Het cv van Marc Ruemekorf: Enrise, Digital Forge, Doen IT, Launchtin en jaren als freelance designer en front-end developer.',
	},
	{
		topic: 'contact',
		label: 'Contact',
		question: 'Hoe kan ik je bereiken?',
		description: 'Neem contact op met Marc Ruemekorf via hallo@marcruemekorf.nl, GitHub of LinkedIn.',
	},
] as const;

export type Topic = (typeof topics)[number]['topic'];
