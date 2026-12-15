import './utils/recoveryDetect';
import './utils/devLogFilters';
import { registerRootComponent } from 'expo';
import { NavigationContainer } from '@react-navigation/native';
import AppNavigator from './navigation/AppNavigator';
import { PopupHost } from './components/AppPopup';

function RootApp() {
  return (
    <>
      <NavigationContainer>
        <AppNavigator />
      </NavigationContainer>
      <PopupHost />
    </>
  );
}

registerRootComponent(RootApp);