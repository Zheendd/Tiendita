export const customOrderTrackingStages = [
  { value: 'request_received', label: 'Encargo recibido' },
  { value: 'purchased', label: 'Comprado' },
  { value: 'in_us', label: 'En Estados Unidos' },
  { value: 'departed_us', label: 'Salió de Estados Unidos' },
  { value: 'in_flight', label: 'En vuelo' },
  { value: 'arrived', label: 'Llegó al país' },
  { value: 'on_the_way', label: 'En camino a casa' },
  { value: 'delivered', label: 'Entregado' },
];

export function getTrackingStageLabel(status) {
  return (
    customOrderTrackingStages.find((stage) => stage.value === status)?.label ||
    'Estado actualizado'
  );
}
