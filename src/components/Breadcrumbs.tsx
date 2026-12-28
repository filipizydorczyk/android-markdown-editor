import { Fragment } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Button, Icon } from 'react-native-paper';

interface BreadcrumbsProps {
  labels: string[];
  onPressItem: (index: number) => void;
}

export function Breadcrumbs({ labels, onPressItem }: BreadcrumbsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.content}
    >
      {labels.map((label, index) => {
        const isCurrent = index === labels.length - 1;
        return (
          <Fragment key={`${index}-${label}`}>
            {index > 0 && <Icon source="chevron-right" size={18} />}
            <Button
              compact
              mode="text"
              disabled={isCurrent}
              onPress={() => onPressItem(index)}
            >
              {label}
            </Button>
          </Fragment>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
});
