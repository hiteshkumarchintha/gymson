import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Text } from '@/components/text';

type Props = { message: string; tone?: 'info' | 'error' | 'success'; action?: { label: string; onPress: () => void } };

export function Notice({ message, tone = 'info', action }: Props) {
  const background = tone === 'error' ? 'errorContainer' : tone === 'success' ? 'lime' : 'inset';
  const color = tone === 'error' ? 'onErrorContainer' : tone === 'success' ? 'onLime' : 'text';
  return (
    <Card background={background} shadow={0} accessibilityLiveRegion="polite">
      <Text color={color}>{message}</Text>
      {action && <Button label={action.label} background="card" color="text" onPress={action.onPress} />}
    </Card>
  );
}
