import { redirect } from 'next/navigation';

/** La raíz no tiene contenido propio: el proxy ya redirige; esto cubre el caso sin proxy. */
export default function RootPage() {
  redirect('/home');
}
