import ProductForm from "@/components/ProductForm";

export default function EditProductPage({ params }) {
  return <ProductForm id={params.id} />;
}
