import {
  type BoxProps as MuiBoxProps,
  Tab as MuiTab,
  Tabs as MuiTabs,
  type TabProps as MuiTabProps,
  type TabsProps as MuiTabsProps,
} from "@mui/material";
import { useState, type JSX, type SyntheticEvent } from "react";
import { TabPanel } from "~/src/components/navigation/tabs/tab-panel";

export type TabsType = { label: string; content: JSX.Element };

type TabsProps = {
  tabs: TabsType[];
  tabsProps?: MuiTabsProps;
  tabProps?: MuiTabProps;
  tabPanelProps?: MuiBoxProps;
};

export function Tabs(props: Readonly<TabsProps>): JSX.Element {
  const { tabs, tabProps, tabsProps, tabPanelProps } = props;

  const [value, setValue] = useState(tabs[0].label);

  function handleChange(_: SyntheticEvent, newValue: string): void {
    setValue(newValue);
  }

  return (
    <>
      <MuiTabs
        value={value}
        onChange={handleChange}
        sx={{ mb: 2, ...tabsProps?.sx }}
        {...tabsProps}
      >
        {tabs.map((tab) => (
          <MuiTab
            key={tab.label}
            label={tab.label}
            value={tab.label}
            {...tabProps}
          />
        ))}
      </MuiTabs>
      {tabs.map((tab) =>
        tab.label === value ? (
          <TabPanel key={tab.label} value={tab.label} boxProps={tabPanelProps}>
            {tab.content}
          </TabPanel>
        ) : null,
      )}
    </>
  );
}
