import { View, StyleSheet, ViewProps } from 'react-native';

interface GlassCardProps extends ViewProps {
    children: React.ReactNode;
}

export const GlassCard = ({ children, style, ...props }: GlassCardProps) => {
    return (
        <View style={[styles.card, style]} {...props}>
            {children}
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        backgroundColor: 'rgba(26, 17, 74, 0.6)',
        borderRadius: 24,
        borderWidth: 1,
        borderColor: 'rgba(177, 168, 217, 0.2)',
        padding: 24,
        overflow: 'hidden',
    }
});
