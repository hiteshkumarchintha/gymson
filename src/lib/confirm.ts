import { Alert } from 'react-native';

/** Asks before something that cannot be undone. Resolves to true when confirmed. */
export function confirm(title: string, message: string, action: string): Promise<boolean> {
  if (process.env.EXPO_OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: action, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
